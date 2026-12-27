import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { z, ZodError } from "zod";
import * as dados from "./dados";
import { lerGithub, lerTudo, type Recurso } from "./servicos";

/**
 * Servidor MCP do painel (Streamable HTTP, sem sessão, respostas em JSON).
 * As instruções abaixo chegam a toda conversa do Claude que tiver o conector
 * ligado: é o "prompt" fixo de como usar o painel.
 */

export const INSTRUCOES = `Painel do Zion: o lugar onde o Zion Bernardo acompanha TODOS os projetos dele (pessoais, de clientes, do trabalho e de estudo), com a situação de cada um, as tarefas, as ideias, os repositórios do GitHub, o que está hospedado na Vercel, Netlify, Cloudflare, Supabase e Neon, e um resumo por semana. Ele lê o painel em zionbernardo.vercel.app/painel; você registra e consulta por aqui. Escreva sempre em português do Brasil, simples e direto.

Quando usar:
- Ao começar a falar de um projeto do Zion, chame ver_projeto para saber a situação, o próximo passo e as tarefas abertas antes de responder.
- Quando ele disser que fez algo, ou quando você terminar um trabalho num projeto dele (em qualquer conversa ou repositório), conclua a tarefa correspondente com concluir_tarefa. Se não houver tarefa para aquilo, crie com situacao "feita" para ficar registrado quem fez e quando.
- Quando surgir algo para fazer depois, crie a tarefa (criar_tarefa) no projeto certo. Pendência que não é de nenhum projeto vai sem projeto.
- Ideia solta ("anota aí", "tive uma ideia") vai para anotar_ideia, não vira projeto sozinha.
- Mantenha atualizados a situação, o progresso (0 a 100) e o próximo passo do projeto (atualizar_projeto) quando algo mudar de verdade.
- Para o resumo semanal: chame dados_da_semana, escreva o resumo (o que andou, o que travou, o que está atrasado, o que vem a seguir, por projeto) e salve com salvar_resumo_semanal.

Regras:
- Leia antes de escrever: procure com listar_projetos ou listar_tarefas para não criar duplicado.
- Projeto se identifica pelo slug (ex.: "lifelyst", "garage405") ou pelo nome; tarefa e ideia, pelo número (#12).
- Não invente progresso, datas nem tarefas que o Zion não falou ou que você não fez.
- Excluir só quando o Zion pedir; prefira cancelar a tarefa ou arquivar o projeto.
- Os campos do portfólio (portfolio, destaque, capa, imagens, funcionalidades e descrição de projeto com portfolio ligado) aparecem no site público: só mude quando o Zion pedir, e nunca coloque dados pessoais, senhas, chaves, endereço ou telefone.
- Projeto do tipo "trabalho" roda na estrutura da empresa onde o Zion trabalha: não ligue repositório, hospedagem nem banco a ele.
- Datas no formato AAAA-MM-DD, no fuso de Florianópolis.`;

type Ferramenta = {
  nome: string;
  titulo: string;
  descricao: string;
  entrada: z.ZodObject;
  leitura?: boolean;
  destrutiva?: boolean;
  rodar: (args: Record<string, unknown>) => Promise<unknown>;
};

const textoOpc = (max: number, d?: string) => (d ? z.string().max(max).describe(d) : z.string().max(max)).optional();
const projetoArg = z.string().min(1).max(100).describe('Slug ("lifelyst"), nome ou id do projeto');
const tarefaArg = z.union([z.string(), z.number()]).describe("Número da tarefa (ex.: 12 ou \"#12\")");
const ideiaArg = z.union([z.string(), z.number()]).describe("Número da ideia (ex.: 3 ou \"#3\")");
const dataArg = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("AAAA-MM-DD");

const camposProjeto = {
  resumo: textoOpc(300, "Uma frase sobre o projeto"),
  descricao: textoOpc(6000, "Texto completo"),
  funcionalidades: z.array(z.string().max(400)).max(40).optional().describe("Lista do que o projeto faz"),
  situacao: z.enum(dados.SITUACOES).optional(),
  progresso: z.number().int().min(0).max(100).optional().describe("0 a 100"),
  proximo_passo: textoOpc(400),
  tipo: z.enum(dados.TIPOS).optional(),
  cliente: textoOpc(80, "Nome do cliente, se for de cliente"),
  site_url: textoOpc(500, "Endereço do site no ar"),
  tecnologias: z.array(z.string().max(60)).max(40).optional(),
  links: z
    .array(z.object({ rotulo: z.string().max(60), url: z.string().max(500) }))
    .max(20)
    .optional()
    .describe("Outros links úteis (documentação, Figma, loja de apps…)"),
  logo: textoOpc(500, 'Caminho da imagem, URL https ou "si:<ícone do simpleicons.org>"'),
  cores: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).max(3).optional().describe("Cores da marca do projeto, em #rrggbb (até 3)"),
  categoria: textoOpc(40),
  ano: textoOpc(20),
};

/** Tira campos internos que não ajudam o Claude e ocupam espaço. */
const limparProjeto = (p: dados.Projeto) => ({
  slug: p.slug,
  nome: p.nome,
  situacao: p.situacao,
  progresso: p.progresso,
  proximo_passo: p.proximo_passo,
  tipo: p.tipo,
  cliente: p.cliente || undefined,
  resumo: p.resumo,
  descricao: p.descricao,
  funcionalidades: p.funcionalidades,
  site_url: p.site_url || undefined,
  links: p.links.length ? p.links : undefined,
  tecnologias: p.tecnologias,
  portfolio: p.portfolio,
  atualizado_em: p.atualizado_em,
});

const limparTarefa = (t: dados.Tarefa) => ({
  numero: t.numero,
  projeto: t.projeto_slug ?? "(pendência geral)",
  titulo: t.titulo,
  detalhe: t.detalhe || undefined,
  situacao: t.situacao,
  prioridade: t.prioridade,
  prazo: t.prazo ?? undefined,
  criada_por: t.criada_por,
  criada_em: t.criado_em,
  feita_por: t.feita_por ?? undefined,
  feita_em: t.feita_em ?? undefined,
});

const limparIdeia = (i: dados.Ideia) => ({
  numero: i.numero,
  titulo: i.titulo,
  detalhe: i.detalhe || undefined,
  situacao: i.situacao,
  projeto: i.projeto_slug ?? undefined,
  criada_por: i.criada_por,
  criada_em: i.criado_em,
});

function mexeu(portfolio = false) {
  revalidatePath("/painel", "layout");
  if (portfolio) {
    revalidateTag("portfolio", { expire: 0 });
    revalidatePath("/");
    revalidatePath("/curriculo");
  }
}

async function comVinculos(itens: Recurso[]) {
  const vinculos = await dados.listarVinculos();
  const repos = new Map(vinculos.filter((v) => v.provedor === "github").map((v) => [v.recurso_id.toLowerCase(), v.projeto_slug]));
  return itens.map((r) => {
    const direto = vinculos.find((v) => v.provedor === r.provedor && v.recurso_id === r.id);
    const peloRepo = r.repo ? repos.get(r.repo.toLowerCase()) : undefined;
    return {
      servico: r.provedor,
      recurso_id: r.id,
      nome: r.nome,
      tipo: r.tipo,
      estado: r.estado,
      url: r.url,
      repo: r.repo,
      atualizado_em: r.atualizadoEm,
      projeto: direto?.projeto_slug ?? peloRepo ?? null,
      ligado_por: direto ? "vinculo" : peloRepo ? "repositorio" : undefined,
    };
  });
}

export const FERRAMENTAS: Ferramenta[] = [
  {
    nome: "painel_resumo",
    titulo: "Visão geral do painel",
    descricao: "Números gerais, projetos em andamento e as pendências mais importantes. Bom para começar.",
    entrada: z.object({}),
    leitura: true,
    rodar: async () => {
      const [numeros, projetos, atrasadas, abertas] = await Promise.all([
        dados.numerosGerais(),
        dados.listarProjetos(),
        dados.listarTarefas({ atrasadas: true, limite: 20 }),
        dados.listarTarefas({ abertas: true, limite: 15 }),
      ]);
      return {
        numeros,
        projetos: projetos.map((p) => ({
          slug: p.slug,
          nome: p.nome,
          situacao: p.situacao,
          progresso: p.progresso,
          proximo_passo: p.proximo_passo || undefined,
          tarefas_abertas: p.tarefas_abertas,
          tarefas_atrasadas: p.tarefas_atrasadas || undefined,
        })),
        atrasadas: atrasadas.map(limparTarefa),
        proximas: abertas.map(limparTarefa),
      };
    },
  },
  {
    nome: "listar_projetos",
    titulo: "Listar projetos",
    descricao: "Lista os projetos com situação, progresso, próximo passo e contagem de tarefas.",
    entrada: z.object({
      situacao: z.enum(dados.SITUACOES).optional(),
      busca: textoOpc(80, "Parte do nome"),
      incluir_arquivados: z.boolean().optional(),
    }),
    leitura: true,
    rodar: async (a) => {
      const lista = await dados.listarProjetos({
        situacao: a.situacao as string | undefined,
        busca: a.busca as string | undefined,
        incluirArquivados: a.incluir_arquivados as boolean | undefined,
      });
      return lista.map((p) => ({
        slug: p.slug,
        nome: p.nome,
        situacao: p.situacao,
        tipo: p.tipo,
        cliente: p.cliente || undefined,
        progresso: p.progresso,
        proximo_passo: p.proximo_passo || undefined,
        tarefas_abertas: p.tarefas_abertas,
        tarefas_atrasadas: p.tarefas_atrasadas,
        tarefas_feitas: p.tarefas_feitas,
        portfolio: p.portfolio,
        servicos: p.vinculos.map((v) => `${v.provedor}:${v.nome || v.recurso_id}`),
      }));
    },
  },
  {
    nome: "ver_projeto",
    titulo: "Ver projeto",
    descricao: "Tudo de um projeto: dados, tarefas (abertas e feitas, com quem fez e quando), ideias e serviços ligados.",
    entrada: z.object({ projeto: projetoArg }),
    leitura: true,
    rodar: async (a) => {
      const d = await dados.detalheProjeto(a.projeto as string);
      if (!d) throw new Error(`Projeto "${a.projeto}" não encontrado. Use listar_projetos.`);
      return {
        ...limparProjeto(d.projeto),
        tarefas: d.tarefas.map(limparTarefa),
        ideias: d.ideias.map(limparIdeia),
        servicos: d.vinculos.map((v) => ({ servico: v.provedor, recurso_id: v.recurso_id, nome: v.nome })),
      };
    },
  },
  {
    nome: "criar_projeto",
    titulo: "Criar projeto",
    descricao: "Cria um projeto novo. Confira antes com listar_projetos se ele já não existe.",
    entrada: z.object({
      nome: z.string().min(1).max(80),
      ...camposProjeto,
      repositorio: textoOpc(200, 'Repositório do GitHub, "dono/nome"'),
    }),
    rodar: async (a) => {
      const { repositorio, ...resto } = a as { repositorio?: string } & dados.EntradaProjeto;
      const p = await dados.criarProjeto(resto, "claude");
      if (repositorio) await dados.vincular(p.slug, "github", repositorio, repositorio.split("/")[1] ?? repositorio);
      mexeu();
      return { criado: limparProjeto(p) };
    },
  },
  {
    nome: "atualizar_projeto",
    titulo: "Atualizar projeto",
    descricao:
      "Muda os campos informados de um projeto (situação, progresso, próximo passo, textos…). Os campos de portfólio vão para o site público: só quando o Zion pedir.",
    entrada: z.object({
      projeto: projetoArg,
      nome: textoOpc(80),
      slug: textoOpc(60, "Novo slug"),
      ...camposProjeto,
      portfolio: z.boolean().optional().describe("Mostrar no portfólio público. Só quando o Zion pedir."),
      destaque: z.boolean().optional(),
      portfolio_ordem: z.number().int().min(0).max(10000).optional(),
      capa: textoOpc(500),
      imagens: z.array(z.string().max(500)).max(30).optional(),
    }),
    rodar: async (a) => {
      const { projeto, ...resto } = a as { projeto: string } & Partial<dados.EntradaProjeto>;
      const antes = await dados.acharProjeto(projeto);
      const p = await dados.atualizarProjeto(projeto, resto);
      mexeu(p.portfolio || !!antes?.portfolio);
      return { atualizado: limparProjeto(p) };
    },
  },
  {
    nome: "listar_tarefas",
    titulo: "Listar tarefas",
    descricao: "Tarefas de um projeto ou de todos. Sem filtro traz abertas e feitas; use abertas=true para as pendências.",
    entrada: z.object({
      projeto: projetoArg.optional(),
      situacao: z.enum(dados.SITUACOES_TAREFA).optional(),
      abertas: z.boolean().optional().describe("Só a fazer e fazendo"),
      atrasadas: z.boolean().optional(),
      gerais: z.boolean().optional().describe("Só as pendências sem projeto"),
      limite: z.number().int().min(1).max(500).optional(),
    }),
    leitura: true,
    rodar: async (a) =>
      (
        await dados.listarTarefas({
          projeto: a.projeto as string | undefined,
          situacao: a.situacao as string | undefined,
          abertas: a.abertas as boolean | undefined,
          atrasadas: a.atrasadas as boolean | undefined,
          geral: a.gerais as boolean | undefined,
          limite: (a.limite as number | undefined) ?? 100,
        })
      ).map(limparTarefa),
  },
  {
    nome: "criar_tarefa",
    titulo: "Criar tarefa",
    descricao:
      'Cria uma tarefa num projeto (ou pendência geral, sem projeto). Para registrar algo que já foi feito, use situacao "feita".',
    entrada: z.object({
      projeto: projetoArg.optional(),
      titulo: z.string().min(1).max(200),
      detalhe: textoOpc(4000),
      prioridade: z.enum(dados.PRIORIDADES).optional(),
      prazo: dataArg.optional(),
      situacao: z.enum(dados.SITUACOES_TAREFA).optional(),
    }),
    rodar: async (a) => {
      const t = await dados.criarTarefa(
        (a.projeto as string | undefined) ?? null,
        {
          titulo: a.titulo as string,
          detalhe: a.detalhe as string | undefined,
          prioridade: a.prioridade as "normal" | undefined,
          prazo: (a.prazo as string | undefined) ?? null,
          situacao: a.situacao as "a_fazer" | undefined,
        },
        "claude",
      );
      mexeu();
      return { criada: limparTarefa(t) };
    },
  },
  {
    nome: "atualizar_tarefa",
    titulo: "Atualizar tarefa",
    descricao: "Muda título, detalhe, situação, prioridade, prazo ou projeto de uma tarefa.",
    entrada: z.object({
      tarefa: tarefaArg,
      titulo: textoOpc(200),
      detalhe: textoOpc(4000),
      situacao: z.enum(dados.SITUACOES_TAREFA).optional(),
      prioridade: z.enum(dados.PRIORIDADES).optional(),
      prazo: dataArg.nullable().optional().describe("AAAA-MM-DD, ou null para tirar"),
      projeto: projetoArg.nullable().optional().describe("Outro projeto, ou null para virar pendência geral"),
    }),
    rodar: async (a) => {
      const { tarefa, ...resto } = a as { tarefa: string | number } & Record<string, unknown>;
      const t = await dados.atualizarTarefa(tarefa, resto as never, "claude");
      mexeu();
      return { atualizada: limparTarefa(t) };
    },
  },
  {
    nome: "concluir_tarefa",
    titulo: "Concluir tarefa",
    descricao: "Marca a tarefa como feita, registrando que foi o Claude e quando.",
    entrada: z.object({ tarefa: tarefaArg }),
    rodar: async (a) => {
      const t = await dados.atualizarTarefa(a.tarefa as string, { situacao: "feita" }, "claude");
      mexeu();
      return { concluida: limparTarefa(t) };
    },
  },
  {
    nome: "excluir_tarefa",
    titulo: "Excluir tarefa",
    descricao: "Apaga a tarefa de vez. Só quando o Zion pedir; normalmente é melhor cancelar.",
    entrada: z.object({ tarefa: tarefaArg }),
    destrutiva: true,
    rodar: async (a) => {
      const t = await dados.excluirTarefa(a.tarefa as string);
      mexeu();
      return { excluida: limparTarefa(t) };
    },
  },
  {
    nome: "listar_ideias",
    titulo: "Listar ideias",
    descricao: "A caixa de ideias, das novas para as antigas.",
    entrada: z.object({ situacao: z.enum(dados.SITUACOES_IDEIA).optional() }),
    leitura: true,
    rodar: async (a) => (await dados.listarIdeias({ situacao: a.situacao as string | undefined })).map(limparIdeia),
  },
  {
    nome: "anotar_ideia",
    titulo: "Anotar ideia",
    descricao: "Guarda uma ideia na caixa de ideias.",
    entrada: z.object({ titulo: z.string().min(1).max(200), detalhe: textoOpc(4000) }),
    rodar: async (a) => {
      const i = await dados.criarIdeia({ titulo: a.titulo as string, detalhe: a.detalhe as string | undefined }, "claude");
      mexeu();
      return { anotada: limparIdeia(i) };
    },
  },
  {
    nome: "atualizar_ideia",
    titulo: "Atualizar ideia",
    descricao: "Muda o título, o detalhe ou a situação de uma ideia.",
    entrada: z.object({
      ideia: ideiaArg,
      titulo: textoOpc(200),
      detalhe: textoOpc(4000),
      situacao: z.enum(dados.SITUACOES_IDEIA).optional(),
    }),
    rodar: async (a) => {
      const { ideia, ...resto } = a as { ideia: string } & Record<string, string>;
      const i = await dados.atualizarIdeia(ideia, resto);
      mexeu();
      return { atualizada: limparIdeia(i) };
    },
  },
  {
    nome: "ideia_vira_projeto",
    titulo: "Transformar ideia em projeto",
    descricao: 'Cria um projeto (situação "ideia") a partir de uma ideia e liga os dois. Só quando o Zion decidir.',
    entrada: z.object({ ideia: ideiaArg }),
    rodar: async (a) => {
      const p = await dados.ideiaParaProjeto(a.ideia as string, "claude");
      mexeu();
      return { projeto: limparProjeto(p) };
    },
  },
  {
    nome: "listar_repositorios",
    titulo: "Repositórios do GitHub",
    descricao: "Todos os repositórios do Zion no GitHub, dizendo quais já estão ligados a um projeto do painel.",
    entrada: z.object({ so_fora_do_painel: z.boolean().optional() }),
    leitura: true,
    rodar: async (a) => {
      const g = await lerGithub();
      if (!g.configurado) return { aviso: "A chave do GitHub ainda não foi configurada no painel." };
      if (g.erro) return { erro: `GitHub: ${g.erro}` };
      const lista = (await comVinculos(g.itens)).map((r) => ({
        repo: r.recurso_id,
        descricao: g.itens.find((x) => x.id === r.recurso_id)?.detalhe,
        privado: g.itens.find((x) => x.id === r.recurso_id)?.privado,
        ultimo_push: r.atualizado_em,
        projeto: r.projeto,
      }));
      return a.so_fora_do_painel ? lista.filter((r) => !r.projeto) : lista;
    },
  },
  {
    nome: "ver_infraestrutura",
    titulo: "Hospedagens e bancos",
    descricao:
      "O que existe na Vercel, Netlify, Cloudflare, Supabase e Neon: nome, estado, endereço e a qual projeto pertence.",
    entrada: z.object({ servico: z.enum(["vercel", "netlify", "cloudflare", "supabase", "neon"]).optional() }),
    leitura: true,
    rodar: async (a) => {
      const tudo = await lerTudo();
      const saida: Record<string, unknown> = {};
      for (const [nome, l] of Object.entries(tudo)) {
        if (a.servico && a.servico !== nome) continue;
        saida[nome] = !l.configurado
          ? "chave não configurada"
          : l.erro
            ? `erro: ${l.erro}`
            : await comVinculos(l.itens);
      }
      return saida;
    },
  },
  {
    nome: "vincular",
    titulo: "Ligar recurso a projeto",
    descricao:
      "Liga um repositório, site, banco ou worker a um projeto. recurso_id é o que aparece em listar_repositorios ou ver_infraestrutura.",
    entrada: z.object({
      projeto: projetoArg,
      servico: z.enum(dados.PROVEDORES),
      recurso_id: z.string().min(1).max(200),
      nome: textoOpc(200),
    }),
    rodar: async (a) => {
      const p = await dados.vincular(
        a.projeto as string,
        a.servico as dados.Provedor,
        a.recurso_id as string,
        (a.nome as string | undefined) ?? (a.recurso_id as string),
      );
      mexeu();
      return { ligado: { projeto: p.slug, servico: a.servico, recurso_id: a.recurso_id } };
    },
  },
  {
    nome: "desvincular",
    titulo: "Desligar recurso",
    descricao: "Desfaz a ligação de um recurso com o projeto.",
    entrada: z.object({ servico: z.enum(dados.PROVEDORES), recurso_id: z.string().min(1).max(200) }),
    rodar: async (a) => {
      await dados.desvincular(a.servico as dados.Provedor, a.recurso_id as string);
      mexeu();
      return { desligado: true };
    },
  },
  {
    nome: "dados_da_semana",
    titulo: "Dados da semana",
    descricao:
      "O que aconteceu numa semana (segunda a domingo): tarefas feitas e por quem, criadas, atrasadas, projetos mexidos e ideias. Base do resumo semanal.",
    entrada: z.object({ data: dataArg.optional().describe("Qualquer dia da semana; padrão: esta semana") }),
    leitura: true,
    rodar: async (a) => {
      const d = await dados.dadosDaSemana((a.data as string | undefined) ?? null);
      return {
        semana: d.semana,
        feitas: d.feitas.map(limparTarefa),
        criadas: d.criadas.map(limparTarefa),
        atrasadas: d.atrasadas.map(limparTarefa),
        projetos_mexidos: d.projetosMexidos,
        ideias: d.ideias.map(limparIdeia),
      };
    },
  },
  {
    nome: "salvar_resumo_semanal",
    titulo: "Salvar resumo semanal",
    descricao: "Grava o resumo escrito da semana (substitui o anterior da mesma semana). Use markdown simples.",
    entrada: z.object({ texto: z.string().min(1).max(12000), data: dataArg.optional() }),
    rodar: async (a) => {
      const semana = await dados.salvarResumo(a.texto as string, (a.data as string | undefined) ?? null, "claude");
      mexeu();
      return { salvo: true, semana };
    },
  },
  {
    nome: "ler_resumos",
    titulo: "Ler resumos semanais",
    descricao: "Os últimos resumos semanais salvos.",
    entrada: z.object({ quantos: z.number().int().min(1).max(52).optional() }),
    leitura: true,
    rodar: async (a) => dados.listarResumos((a.quantos as number | undefined) ?? 4),
  },
];

// ─── Protocolo ─────────────────────────────────────────────────────────────

const VERSOES = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

type Pedido = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };

const resposta = (id: Pedido["id"], result: unknown) => ({ jsonrpc: "2.0", id, result });
const falha = (id: Pedido["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

function erroLegivel(e: unknown) {
  if (e instanceof ZodError) return e.issues.map((i) => `${i.path.join(".") || "entrada"}: ${i.message}`).join("; ");
  if (e instanceof Error) return e.message;
  return "Erro desconhecido";
}

export function listaDeFerramentas() {
  return FERRAMENTAS.map((f) => ({
    name: f.nome,
    title: f.titulo,
    description: f.descricao,
    inputSchema: z.toJSONSchema(f.entrada, { io: "input", unrepresentable: "any" }),
    annotations: {
      title: f.titulo,
      readOnlyHint: !!f.leitura,
      destructiveHint: !!f.destrutiva,
      idempotentHint: !!f.leitura,
      openWorldHint: false,
    },
  }));
}

/** Atende uma mensagem JSON-RPC. Notificações devolvem null (sem resposta). */
export async function atender(msg: Pedido) {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return falha(null, -32600, "Pedido inválido");
  const notificacao = msg.id === undefined;
  if (notificacao) return null;

  switch (msg.method) {
    case "initialize": {
      const pedida = String(msg.params?.protocolVersion ?? "");
      return resposta(msg.id, {
        protocolVersion: VERSOES.includes(pedida) ? pedida : VERSOES[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "painel-zion", title: "Painel do Zion", version: "1.0.0" },
        instructions: INSTRUCOES,
      });
    }
    case "ping":
      return resposta(msg.id, {});
    case "tools/list":
      return resposta(msg.id, { tools: listaDeFerramentas() });
    case "tools/call": {
      const nome = String(msg.params?.name ?? "");
      const f = FERRAMENTAS.find((x) => x.nome === nome);
      if (!f) return falha(msg.id, -32602, `Ferramenta desconhecida: ${nome}`);
      try {
        const args = f.entrada.parse(msg.params?.arguments ?? {});
        const r = await f.rodar(args);
        return resposta(msg.id, { content: [{ type: "text", text: JSON.stringify(r, null, 1) }] });
      } catch (e) {
        return resposta(msg.id, { content: [{ type: "text", text: erroLegivel(e) }], isError: true });
      }
    }
    case "resources/list":
      return resposta(msg.id, { resources: [] });
    case "prompts/list":
      return resposta(msg.id, { prompts: [] });
    default:
      return falha(msg.id, -32601, `Método não suportado: ${msg.method}`);
  }
}
