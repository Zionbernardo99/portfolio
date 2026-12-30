import Link from "next/link";
import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, CircleHelp, Database, Globe } from "lucide-react";
import { pagueiVps } from "@/app/painel/acoes";
import { AvisosVps } from "@/components/painel/avisos-vps";
import { Confirmar } from "@/components/painel/cliente";
import { reais } from "@/components/painel/dinheiro";
import { LogoProjeto } from "@/components/painel/logo";
import { Markdown } from "@/components/painel/markdown";
import { AvisoControle, ControleApp } from "@/components/painel/controle-app";
import { Medidor } from "@/components/painel/medidor";
import { EditarVps } from "@/components/painel/vps";
import { GraficoVps } from "@/components/painel/vps-grafico";
import { botaoPequeno, botaoSecundario, Cartao, dataCurta, Estado, quando, Subtitulo, Titulo, Vazio } from "@/components/painel/ui";
import { config } from "@/painel/config";
import { coolifyLigado, recursoDoContainer, recursosCoolify, type RecursoCoolify } from "@/painel/coolify";
import { listarProjetos } from "@/painel/dados";
import type { Tom } from "@/painel/servicos";
import {
  alertasVps,
  BACKUP_VELHO,
  chaveMedidor,
  desligadoDeProposito,
  diasAte,
  erroBanco,
  FAIXAS,
  historico,
  hostDe,
  lerVps,
  semNoticia,
  situacaoSite,
  ultimaLeitura,
  type Alerta,
  type App,
  type Leitura,
  type Site,
} from "@/painel/vps";

export const dynamic = "force-dynamic";

const COOLIFY = "https://coolify.zionbernardo.tech";
const HOSTINGER = "https://hpanel.hostinger.com/vps";

const fmtGb = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const gb = (b: number) => `${fmtGb.format(b / 1024 ** 3)} GB`;
const tamanho = (b: number) =>
  b <= 0
    ? "0 MB"
    : b >= 1024 ** 3 ? gb(b) : b >= 1024 ** 2 ? `${fmtGb.format(b / 1024 ** 2)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
const pct = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

/** "há 3 dias", "há 5 horas", "há 12 min" */
function ha(segundos: number) {
  const s = Math.max(0, segundos);
  if (s < 3600) return `há ${Math.max(1, Math.round(s / 60))} min`;
  if (s < 86_400) return `há ${Math.round(s / 3600)} h`;
  const d = Math.floor(s / 86_400);
  return `há ${d} ${d === 1 ? "dia" : "dias"}`;
}

function emDias(d: number) {
  if (d === 0) return "é hoje";
  if (d === 1) return "é amanhã";
  if (d > 1) return `faltam ${d} dias`;
  return d === -1 ? "venceu ontem" : `venceu há ${-d} dias`;
}

// ─── Pagamento ─────────────────────────────────────────────────────────────

function Pagamento({ v }: { v: Awaited<ReturnType<typeof lerVps>> }) {
  if (!v?.vence_em) {
    return (
      <Cartao className="flex flex-col justify-center">
        <p className="text-sm text-suave">Próximo pagamento</p>
        <p className="mt-1 text-sm text-apagado">Sem data. Abra “Editar dados” e escolha o dia.</p>
      </Cartao>
    );
  }
  const dias = diasAte(v.vence_em);
  const tom: Tom = dias < 0 ? "erro" : dias <= 7 ? "alerta" : "ok";
  const reembolso = v.reembolso_ate ? diasAte(v.reembolso_ate) : null;
  const proximo = v.renovacao_centavos ?? v.valor_centavos;
  const [a, m, d] = v.vence_em.split("-").map(Number);
  // Igual ao banco: 31 de jan. + 1 mês = 28 de fev.
  const alvo = m - 1 + (v.frequencia === "anual" ? 12 : 1);
  const ultimoDia = new Date(Date.UTC(a, alvo + 1, 0)).getUTCDate();
  const depois = new Date(Date.UTC(a, alvo, Math.min(d, ultimoDia), 12)).toISOString().slice(0, 10);

  return (
    <Cartao className="relative overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="text-sm text-suave">Próximo pagamento</p>
        <Estado tom={tom}>{emDias(dias)}</Estado>
      </div>
      <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-texto sm:text-4xl">{dataCurta(v.vence_em)}</p>
      {proximo !== null && (
        <p className="mt-1 text-sm text-suave">
          <span className="font-mono tabular-nums text-texto">{reais(proximo)}</span> {v.frequencia === "anual" ? "por ano" : "por mês"}
          {v.valor_centavos !== null && v.renovacao_centavos !== null && v.valor_centavos !== v.renovacao_centavos && (
            <span className="text-apagado"> · desta vez foi {reais(v.valor_centavos)}</span>
          )}
        </p>
      )}
      {reembolso !== null && reembolso >= 0 && (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-xs text-amber-200">
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>
            Dá para pedir o dinheiro de volta até <strong className="font-semibold">{dataCurta(v.reembolso_ate)}</strong>
            {reembolso === 0 ? " (hoje)" : ` (${reembolso === 1 ? "falta 1 dia" : `faltam ${reembolso} dias`})`}. Decida se fica com ela antes disso.
          </span>
        </p>
      )}
      <form action={pagueiVps} className="mt-4">
        <Confirmar pergunta={`Marcar como pago? O próximo pagamento passa para ${dataCurta(depois)}.`} className={botaoPequeno}>
          <CircleCheck className="size-3.5" /> Já paguei
        </Confirmar>
      </form>
    </Cartao>
  );
}

// ─── Situação agora ────────────────────────────────────────────────────────

function Situacao({ l }: { l: { recebido_em: string; dados: Leitura } | null }) {
  if (!l) {
    return (
      <Cartao className="flex flex-col justify-center">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-suave">Situação</p>
          <Estado tom="neutro">Medidor desligado</Estado>
        </div>
        <p className="mt-2 text-sm text-apagado">
          Ligue o medidor (lá embaixo, em “Como ligar o medidor”) para ver o uso, o que está rodando e as proteções.
        </p>
      </Cartao>
    );
  }
  const calado = semNoticia(l.recebido_em);
  const s = l.dados.sistema;
  const v = l.dados.versoes;
  const linhas: [string, ReactNode][] = [];
  if (s?.ligado_desde) linhas.push(["Ligada", ha(l.dados.medido_em - s.ligado_desde).replace("há", "faz")]);
  if (s?.nome) linhas.push(["Sistema", s.nome]);
  if (v?.coolify) linhas.push(["Coolify", v.coolify]);
  if (v?.docker) linhas.push(["Docker", v.docker]);
  if (s?.host) linhas.push(["Nome", <span key="h" className="font-mono text-xs">{s.host}</span>]);

  return (
    <Cartao>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-suave">Situação</p>
        <Estado tom={calado ? "erro" : "ok"}>{calado ? "Atenção" : "No ar"}</Estado>
      </div>
      <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-texto sm:text-4xl">{calado ? "Sem notícia" : "Funcionando"}</p>
      <p className="mt-1 text-sm text-suave">Última leitura {quando(l.recebido_em)}</p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {linhas.map(([k, val]) => (
          <div key={k} className="contents">
            <dt className="text-apagado">{k}</dt>
            <dd className="min-w-0 truncate text-texto">{val}</dd>
          </div>
        ))}
      </dl>
    </Cartao>
  );
}

// ─── Medidores ─────────────────────────────────────────────────────────────

// ─── O que roda na VPS ─────────────────────────────────────────────────────

type ProjetoCurto = { slug: string; nome: string; logo: string };

function estadoApp(a: App, r: RecursoCoolify | null, desligados: string[]): { tom: Tom; texto: string; rodando: boolean } {
  // O Coolify sabe na hora; a leitura do medidor pode ter até 5 minutos.
  const estado = r?.estado || a.estado;
  const rodando = estado === "running";
  // O construtor do Coolify só liga durante um deploy: parado é o normal dele.
  if (!rodando && a.nome?.startsWith("buildx_buildkit")) return { tom: "neutro", texto: "Só no deploy", rodando };
  if (["starting", "restarting"].includes(estado ?? "")) return { tom: "alerta", texto: "Ligando", rodando };
  if (!rodando && desligadoDeProposito(a.container, desligados)) return { tom: "neutro", texto: "Desligado", rodando };
  if (!rodando) return { tom: estado === "exited" || estado === "stopped" ? "erro" : "alerta", texto: estado === "exited" || estado === "stopped" ? "Parado" : (estado ?? "?"), rodando };
  if (a.saude === "doente") return { tom: "erro", texto: "Com problema", rodando };
  return { tom: "ok", texto: "Rodando", rodando };
}

function Apps({
  apps,
  ramTotal,
  projetos,
  recursos,
  desligados,
}: {
  apps: App[];
  ramTotal: number;
  projetos: ProjetoCurto[];
  recursos: RecursoCoolify[];
  desligados: string[];
}) {
  const grupos = new Map<string, App[]>();
  for (const a of apps) {
    const k = a.projeto || "";
    grupos.set(k, [...(grupos.get(k) ?? []), a]);
  }
  const lista = [...grupos.entries()]
    .map(([chave, itens]) => ({ chave, itens: itens.sort((x, y) => y.ram - x.ram), ram: itens.reduce((n, a) => n + a.ram, 0), cpu: itens.reduce((n, a) => n + a.cpu, 0) }))
    .sort((x, y) => y.ram - x.ram);

  return (
    <ul className="space-y-3">
      {lista.map((g) => {
        const p = projetos.find((x) => x.slug === g.chave);
        const nome = g.chave === "coolify" ? "Coolify (o próprio sistema)" : p?.nome ?? (g.chave || "Sem projeto");
        const logo = g.chave === "coolify" ? "si:coolify" : p?.logo;
        return (
          <li key={g.chave}>
            <Cartao className="p-0!">
              <div className="flex flex-wrap items-center gap-3 border-b border-borda px-5 py-3">
                <LogoProjeto logo={logo} nome={nome} tamanho={28} />
                {p ? (
                  <Link href={`/painel/projetos/${p.slug}`} className="font-display font-semibold text-texto hover:underline">
                    {nome}
                  </Link>
                ) : (
                  <span className="font-display font-semibold text-texto">{nome}</span>
                )}
                <span className="ml-auto font-mono text-xs tabular-nums text-suave">
                  {tamanho(g.ram)} · {pct(g.cpu)} do processador
                </span>
              </div>
              <ul className="divide-y divide-borda">
                {g.itens.map((a) => {
                  // O próprio Coolify não aparece no menu: desligar ele derruba tudo.
                  const r = g.chave === "coolify" ? null : recursoDoContainer(a.container, recursos);
                  const e = estadoApp(a, r, desligados);
                  const parte = ramTotal > 0 ? a.ram / ramTotal : 0;
                  return (
                    <li
                      key={a.container ?? a.nome}
                      className="pn-app grid grid-cols-[1fr_auto_2rem] items-center gap-x-3 gap-y-1.5 px-5 py-2.5 sm:grid-cols-[minmax(0,14rem)_auto_1fr_auto_2rem] sm:gap-x-4"
                    >
                      <span className="min-w-0 truncate text-sm text-texto" title={a.container ?? undefined}>
                        {a.nome}
                      </span>
                      <Estado tom={e.tom}>{e.texto}</Estado>
                      <span className="size-8 sm:order-last">{r && <ControleApp uuid={r.uuid} nome={r.nome} rodando={e.rodando} />}</span>
                      <div className="col-span-3 h-1.5 overflow-hidden rounded-full bg-[#e76624]/15 sm:col-span-1" title={`Memória: ${tamanho(a.ram)}`}>
                        {a.ram > 0 && <div className="pn-barra h-full w-full rounded-full bg-[#e76624]" style={{ scale: `${Math.max(parte, 0.01)} 1` }} />}
                      </div>
                      <span className="col-span-3 text-right font-mono text-xs tabular-nums text-suave sm:col-span-1 sm:w-36">
                        {tamanho(a.ram)} · {pct(a.cpu)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Cartao>
          </li>
        );
      })}
    </ul>
  );
}

// ─── Proteções ─────────────────────────────────────────────────────────────

type Item = { tom: Tom; titulo: string; detalhe?: string };

function protecoes(d: Leitura): Item[] {
  const s = d.seguranca;
  const itens: Item[] = [];
  const nao = (titulo: string): Item => ({ tom: "neutro", titulo, detalhe: "Não deu para conferir agora." });

  if (!s) return itens;
  itens.push(
    s.ssh_senha === null || s.ssh_senha === undefined
      ? nao("Entrar com senha")
      : s.ssh_senha
        ? { tom: "erro", titulo: "Dá para entrar com senha", detalhe: "Deveria entrar só com a chave SSH." }
        : { tom: "ok", titulo: "Entra só com a chave SSH", detalhe: "Entrar com senha está desligado." },
  );
  if (s.ssh_root)
    itens.push(
      s.ssh_root === "yes"
        ? { tom: "alerta", titulo: "O root entra com senha" }
        : { tom: "ok", titulo: s.ssh_root === "no" ? "O root não entra pelo SSH" : "O root só entra com a chave" },
    );
  itens.push(
    s.fail2ban
      ? {
          tom: "ok",
          titulo: "Fail2ban ligado",
          detalhe:
            s.bloqueados === null || s.bloqueados === undefined
              ? "Bloqueia quem erra a senha várias vezes."
              : `${s.bloqueados} ${s.bloqueados === 1 ? "endereço bloqueado" : "endereços bloqueados"} agora${s.bloqueados_total ? `, ${s.bloqueados_total} desde que ligou` : ""}.`,
        }
      : { tom: "erro", titulo: "Fail2ban desligado", detalhe: "Ninguém está bloqueando quem tenta adivinhar a senha." },
  );
  itens.push(
    s.atualizacao_automatica
      ? { tom: "ok", titulo: "Atualizações de segurança automáticas" }
      : { tom: "alerta", titulo: "Atualizações automáticas desligadas" },
  );
  if (s.pendentes !== null && s.pendentes !== undefined)
    itens.push(
      s.pendentes === 0
        ? { tom: "ok", titulo: "Sistema em dia" }
        : {
            tom: s.pendentes_seguranca ? "alerta" : "neutro",
            titulo: `${s.pendentes} ${s.pendentes === 1 ? "atualização esperando" : "atualizações esperando"}`,
            detalhe: s.pendentes_seguranca ? `${s.pendentes_seguranca} de segurança.` : "Nenhuma de segurança.",
          },
    );
  if (d.sistema?.reiniciar) itens.push({ tom: "alerta", titulo: "Precisa reiniciar", detalhe: "Uma atualização só termina depois de reiniciar a VPS." });
  return itens;
}

const icone: Record<Tom, ReactNode> = {
  ok: <CircleCheck className="size-4 text-emerald-300" aria-hidden />,
  alerta: <CircleAlert className="size-4 text-amber-300" aria-hidden />,
  erro: <CircleAlert className="size-4 text-rose-300" aria-hidden />,
  neutro: <CircleHelp className="size-4 text-zinc-400" aria-hidden />,
};
const leitor: Record<Tom, string> = { ok: "Certo", alerta: "Atenção", erro: "Problema", neutro: "Sem conferir" };

// ─── Precisa de atenção ────────────────────────────────────────────────────

function Atencao({ alertas }: { alertas: Alerta[] }) {
  if (!alertas.length) return null;
  const grave = alertas.some((a) => a.tom === "erro");
  return (
    <section
      className={`mb-8 rounded-2xl border px-5 py-4 ${grave ? "border-rose-400/25 bg-rose-400/[0.06]" : "border-amber-400/20 bg-amber-400/[0.06]"}`}
      aria-label="Precisa de atenção"
    >
      <p className={`flex items-center gap-2 font-display font-semibold ${grave ? "text-rose-200" : "text-amber-200"}`}>
        <CircleAlert className="size-4" aria-hidden /> Precisa de atenção
      </p>
      <ul className="mt-2 space-y-1.5">
        {alertas.map((a) => (
          <li key={a.texto} className="flex items-start gap-2 text-sm text-texto">
            <span className="mt-0.5">{icone[a.tom]}</span>
            <span>
              <span className="sr-only">{leitor[a.tom]}: </span>
              {a.texto}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ─── Sites dos projetos ────────────────────────────────────────────────────

function Sites({ sites, projetos }: { sites: Site[] | null | undefined; projetos: (ProjetoCurto & { site_url: string })[] }) {
  if (sites === undefined || sites === null) {
    return <Vazio>Aparece quando o medidor estiver na versão nova. Rode de novo o comando de “Como ligar o medidor”.</Vazio>;
  }
  if (!sites.length) {
    return <Vazio>Nenhum projeto com site ainda, ou a primeira conferência ainda não rodou (leva até 5 minutos).</Vazio>;
  }
  return (
    <Cartao className="p-0!">
      <ul className="divide-y divide-borda">
        {sites.map((s) => {
          const p = projetos.find((x) => x.site_url === s.url);
          const e = situacaoSite(s);
          return (
            <li key={s.url} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 px-5 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]">
              <LogoProjeto logo={p?.logo} nome={p?.nome ?? hostDe(s.url)} tamanho={28} />
              <span className="min-w-0">
                {p ? (
                  <Link href={`/painel/projetos/${p.slug}`} className="block truncate text-sm font-medium text-texto hover:underline">
                    {p.nome}
                  </Link>
                ) : (
                  <span className="block truncate text-sm font-medium text-texto">{hostDe(s.url)}</span>
                )}
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-apagado hover:underline">
                  {hostDe(s.url)}
                </a>
                {e.motivo && <span className={`block text-xs ${e.tom === "erro" ? "text-rose-300" : "text-amber-300"}`}>{e.motivo}</span>}
              </span>
              {e.tom === "ok" && typeof s.ms === "number" && (
                <span className="hidden font-mono text-xs tabular-nums text-suave sm:inline">{s.ms.toLocaleString("pt-BR")} ms</span>
              )}
              <span className="col-start-2 sm:col-start-auto">
                <Estado tom={e.tom}>{e.texto}</Estado>
              </span>
            </li>
          );
        })}
      </ul>
    </Cartao>
  );
}

// ─── Backups ───────────────────────────────────────────────────────────────

type LinhaBackup = { chave: string; nome: string; detalhe: string; tom: Tom; texto: string; logo?: string; tecnico?: string };

function backups(d: Leitura): LinhaBackup[] {
  const linhas: LinhaBackup[] = [];
  const b = d.backup;
  if (b) {
    const idade = b.ultimo ? d.medido_em - b.ultimo : null;
    linhas.push({
      chave: "coolify",
      nome: "Coolify",
      logo: "si:coolify",
      detalhe: b.ultimo
        ? `${quando(new Date(b.ultimo * 1000))}${b.tamanho ? ` · ${tamanho(b.tamanho)}` : ""} · cópia no Backblaze`
        : "Nenhum backup na VPS ainda",
      ...(idade === null ? { tom: "alerta", texto: "Sem backup" } : idade > BACKUP_VELHO ? { tom: "alerta", texto: "Velho" } : { tom: "ok", texto: "Em dia" }),
    });
  }
  for (const x of d.bancos ?? []) {
    const idade = x.ultimo ? d.medido_em - x.ultimo : null;
    const guardados = x.quantos ? ` · ${x.quantos} ${x.quantos === 1 ? "guardado" : "guardados"}` : "";
    let estado: Pick<LinhaBackup, "tom" | "texto">;
    if (!x.ativo) estado = { tom: "neutro", texto: "Desligado" };
    else if (x.erro) estado = { tom: "erro", texto: "Deu erro" };
    else if (idade === null) estado = { tom: "neutro", texto: "Ainda não rodou" };
    else if (idade > BACKUP_VELHO) estado = { tom: "alerta", texto: "Velho" };
    else estado = { tom: "ok", texto: "Em dia" };
    linhas.push({
      chave: `banco-${x.nome}`,
      nome: `Banco ${x.nome}`,
      tecnico: x.erro ?? undefined,
      detalhe: x.erro
        ? `Erro: ${erroBanco(x.erro)}${x.tentado ? ` (${quando(new Date(x.tentado * 1000))})` : ""}`
        : x.ultimo
          ? `${quando(new Date(x.ultimo * 1000))}${x.tamanho ? ` · ${tamanho(x.tamanho)}` : ""}${guardados}`
          : "Roda todo dia às 3h20",
      ...estado,
    });
  }
  return linhas;
}

function Backups({ d }: { d: Leitura }) {
  const linhas = backups(d);
  if (!linhas.length) return <Vazio>Nenhum backup encontrado na VPS.</Vazio>;
  return (
    <Cartao className="p-0!">
      <ul className="divide-y divide-borda">
        {linhas.map((l) => (
          <li key={l.chave} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 px-5 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
            {l.logo ? (
              <LogoProjeto logo={l.logo} nome={l.nome} tamanho={28} />
            ) : (
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-suave">
                <Database className="size-4" aria-hidden />
              </span>
            )}
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-texto">{l.nome}</span>
              <span className="block break-words text-xs text-apagado" title={l.tecnico}>
                {l.detalhe}
              </span>
            </span>
            <span className="col-start-2 sm:col-start-auto">
              <Estado tom={l.tom}>{l.texto}</Estado>
            </span>
          </li>
        ))}
      </ul>
    </Cartao>
  );
}

/** Passo a passo para criar a chave do Coolify (só aparece enquanto não tem). */
function ComoControlar() {
  return (
    <details className="pn-sanfona mt-4 rounded-2xl border border-borda bg-superficie/80 px-5 py-4">
      <summary className="cursor-pointer text-sm font-medium text-texto">Ligar, desligar e apagar os apps daqui</summary>
      <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-suave">
        <li>
          No Coolify, abra <span className="text-texto">Settings</span>, <span className="text-texto">Advanced</span> e ligue{" "}
          <span className="text-texto">API Access</span>. Deixe a lista de IPs permitidos vazia.
        </li>
        <li>
          Abra <span className="text-texto">Keys &amp; Tokens</span>, <span className="text-texto">API tokens</span> e crie uma chave com só{" "}
          <span className="font-mono text-texto">read</span>, <span className="font-mono text-texto">deploy</span> e{" "}
          <span className="font-mono text-texto">delete</span>.
        </li>
        <li>
          Na Vercel, no projeto zionbernardo, guarde a chave como <span className="font-mono text-texto">COOLIFY_TOKEN</span> (marque Sensitive) e
          faça um Redeploy.
        </li>
      </ol>
    </details>
  );
}

// ─── Página ────────────────────────────────────────────────────────────────

export default async function PaginaVps() {
  const [v, l, pontos, projetos, coolify] = await Promise.all([
    lerVps(),
    ultimaLeitura(),
    historico(),
    listarProjetos({ incluirArquivados: true }),
    recursosCoolify(),
  ]);
  const d = l?.dados;
  const ram = d?.ram;
  const disco = d?.disco;
  const itens = d ? protecoes(d) : [];
  const alertas = alertasVps(l);
  const medidor = `${config.url}/api/painel/vps?chave=${chaveMedidor()}`;
  const comando = [
    `sudo curl -fsSL ${config.url}/vps/medidor.py -o /usr/local/bin/painel-vps && sudo chmod 700 /usr/local/bin/painel-vps`,
    `echo 'PAINEL_VPS_URL=${medidor}' | sudo tee /etc/painel-vps.env > /dev/null && sudo chmod 600 /etc/painel-vps.env`,
    `printf '%s\n' '*/5 * * * * root /usr/bin/python3 /usr/local/bin/painel-vps > /dev/null 2>&1' '20 6 * * * root /usr/bin/python3 /usr/local/bin/painel-vps bancos > /dev/null 2>&1' | sudo tee /etc/cron.d/painel-vps > /dev/null`,
    `sudo /usr/bin/python3 /usr/local/bin/painel-vps && echo "Medidor ligado"`,
  ].join("\n");
  const sub = [v?.provedor, v?.plano, v?.regiao].filter(Boolean).join(" · ");

  return (
    <>
      <Titulo
        sub={sub || undefined}
        acao={
          <div className="flex flex-wrap gap-2">
            <EditarVps v={v} />
            <a href={COOLIFY} target="_blank" rel="noopener noreferrer" className={botaoSecundario}>
              <LogoProjeto logo="si:coolify" nome="Coolify" tamanho={18} /> Coolify
            </a>
            <a href={HOSTINGER} target="_blank" rel="noopener noreferrer" className={botaoSecundario}>
              <LogoProjeto logo="si:hostinger" nome="Hostinger" tamanho={18} /> Hostinger
            </a>
          </div>
        }
      >
        {v?.nome ?? "VPS"}
      </Titulo>

      <Atencao alertas={alertas} />

      <section className="mb-8 grid gap-4 md:grid-cols-2">
        <Pagamento v={v} />
        <Situacao l={l} />
      </section>

      {d && (
        <section className="mb-8">
          <Subtitulo>Uso agora</Subtitulo>
          <div className="grid gap-4 sm:grid-cols-3">
            <Medidor
              titulo="Processador"
              faixas={FAIXAS.processador}
              valor={d.cpu.uso ?? null}
              detalhe={`${d.cpu.nucleos} ${d.cpu.nucleos === 1 ? "núcleo" : "núcleos"}${d.cpu.carga ? ` · carga ${d.cpu.carga.map((c) => c.toLocaleString("pt-BR")).join(" · ")}` : ""}`}
            />
            <Medidor
              titulo="Memória"
              faixas={FAIXAS.memoria}
              valor={ram && ram.total ? (100 * ram.usada) / ram.total : null}
              detalhe={ram ? `${gb(ram.usada)} de ${gb(ram.total)}` : "Sem leitura"}
            />
            <Medidor
              titulo="Disco"
              faixas={FAIXAS.disco}
              valor={disco && disco.total ? (100 * disco.usado) / disco.total : null}
              detalhe={disco ? `${gb(disco.usado)} de ${gb(disco.total)} · ${gb(disco.total - disco.usado)} livres` : "Sem leitura"}
            />
          </div>
        </section>
      )}

      {pontos.length >= 2 && (
        <section className="mb-8">
          <Subtitulo>Últimas 24 horas</Subtitulo>
          <Cartao>
            <GraficoVps pontos={pontos} />
          </Cartao>
        </section>
      )}

      {d && (
        <section className="mb-8 grid gap-4 lg:grid-cols-2">
          <div className="min-w-0">
            <Subtitulo>
              <Globe className="mr-1.5 inline size-4 align-[-2px] text-suave" aria-hidden />
              Sites dos projetos
            </Subtitulo>
            <Sites sites={d.sites} projetos={projetos} />
          </div>
          <div className="min-w-0">
            <Subtitulo>
              <Database className="mr-1.5 inline size-4 align-[-2px] text-suave" aria-hidden />
              Backups
            </Subtitulo>
            <Backups d={d} />
          </div>
        </section>
      )}

      {d?.apps && (
        <section className="mb-8">
          <Subtitulo>
            O que roda nela <span className="ml-1 text-sm font-normal text-apagado">memória e processador de cada projeto</span>
          </Subtitulo>
          {coolify?.erro && (
            <p role="alert" className="mb-3 flex items-center gap-1.5 text-xs text-amber-300">
              <CircleAlert className="size-3.5 shrink-0" aria-hidden /> Ligar e desligar daqui não está funcionando: {coolify.erro}
            </p>
          )}
          {d.apps.length ? (
            <Apps apps={d.apps} ramTotal={ram?.total ?? 0} projetos={projetos} recursos={coolify?.lista ?? []} desligados={l?.desligados ?? []} />
          ) : (
            <Vazio>Nada rodando no Docker.</Vazio>
          )}
          {coolifyLigado() ? <AvisoControle /> : <ComoControlar />}
        </section>
      )}

      <section className="mb-8 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <Subtitulo>Proteções</Subtitulo>
          {itens.length ? (
            <Cartao className="p-0!">
              <ul className="divide-y divide-borda">
                {itens.map((i) => (
                  <li key={i.titulo} className="flex items-start gap-3 px-5 py-3">
                    <span className="mt-0.5">{icone[i.tom]}</span>
                    <span className="min-w-0">
                      <span className="sr-only">{leitor[i.tom]}: </span>
                      <span className="block text-sm text-texto">{i.titulo}</span>
                      {i.detalhe && <span className="block text-xs text-apagado">{i.detalhe}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </Cartao>
          ) : (
            <Vazio>Aparece quando o medidor estiver ligado.</Vazio>
          )}
        </div>
        <div>
          <Subtitulo>Anotações</Subtitulo>
          <Cartao className="text-sm text-suave">
            {v?.notas ? <Markdown texto={v.notas} /> : <p className="text-apagado">Nada anotado. Use “Editar dados”.</p>}
          </Cartao>
        </div>
      </section>

      <AvisosVps />

      <details className="pn-sanfona rounded-2xl border border-borda bg-superficie/80 px-5 py-4 text-sm" open={!l}>
        <summary className="cursor-pointer font-medium text-texto">Como ligar o medidor</summary>
        <div className="mt-3 space-y-3 text-suave">
          <p>
            O medidor é um programa pequeno que roda na VPS a cada 5 minutos e manda para cá o uso, o que está rodando e as proteções. Ele só
            lê: não muda nada na VPS e não manda senhas nem arquivos.{" "}
            <a href="/vps/medidor.py" target="_blank" className="text-violet-300 underline-offset-4 hover:underline">
              Ver o código dele
            </a>
            .
          </p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>Entre no terminal da VPS (Hostinger, Terminal, ou SSH pelo PowerShell).</li>
            <li>
              Cole tudo isto de uma vez e aperte Enter. Tem uma senha dentro: não mande para ninguém.
              <code className="mt-1 block select-all whitespace-pre-wrap break-all rounded-lg bg-white/[0.05] px-3 py-2 font-mono text-xs text-texto">
                {comando}
              </code>
            </li>
            <li>Se aparecer “Medidor ligado”, recarregue esta página.</li>
          </ol>
          <p className="text-xs text-apagado">
            Para desligar: <code className="font-mono">sudo rm /etc/cron.d/painel-vps /etc/painel-vps.env /usr/local/bin/painel-vps</code>
          </p>
        </div>
      </details>

      <details className="pn-sanfona mt-3 rounded-2xl border border-borda bg-superficie/80 px-5 py-4 text-sm" open={!!d && !d.bancos?.length}>
        <summary className="cursor-pointer font-medium text-texto">Como guardar os bancos</summary>
        <div className="mt-3 space-y-3 text-suave">
          <p>
            Todo dia às 3h20 o medidor faz uma cópia de cada banco que você cadastrar e guarda as 7 últimas na própria VPS. Assim o banco
            fica guardado fora do Supabase e do Neon. Os endereços dos bancos ficam só na VPS, num arquivo que só o root lê.
          </p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>Antes, rode de novo o comando de “Como ligar o medidor”, para ele ficar na versão nova.</li>
            <li>
              Para cada banco, rode o comando abaixo trocando <code className="font-mono text-texto">NOME</code> por um nome curto (por exemplo{" "}
              <code className="font-mono text-texto">lifelyst</code> ou <code className="font-mono text-texto">painel</code>). Ele pede o
              endereço do banco: cole e aperte Enter. O endereço não aparece na tela.
              <code className="mt-1 block select-all whitespace-pre-wrap break-all rounded-lg bg-white/[0.05] px-3 py-2 font-mono text-xs text-texto">
                sudo python3 /usr/local/bin/painel-vps banco-novo NOME
              </code>
            </li>
            <li>
              Para fazer a primeira cópia agora e ver se deu certo:
              <code className="mt-1 block select-all whitespace-pre-wrap break-all rounded-lg bg-white/[0.05] px-3 py-2 font-mono text-xs text-texto">
                sudo python3 /usr/local/bin/painel-vps bancos
              </code>
              Na primeira vez ele baixa o programa do Postgres, então demora um pouco. Depois de uns 5 minutos o resultado aparece aqui em
              Backups.
            </li>
          </ol>
          <p className="text-xs text-apagado">
            Para parar o backup de um banco: <code className="font-mono">sudo python3 /usr/local/bin/painel-vps banco-tirar NOME</code>. As
            cópias ficam em <code className="font-mono">/var/backups/painel-bancos</code>.
          </p>
        </div>
      </details>
    </>
  );
}
