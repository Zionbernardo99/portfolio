/**
 * TUDO o que aparece no site sai deste arquivo.
 *
 * Para atualizar o portfólio você só precisa mexer aqui: trocar textos,
 * acrescentar um projeto, um curso, uma empresa. O resto do código lê estas
 * listas e monta as seções (com as animações) sozinho.
 *
 * Imagens: coloque os arquivos dentro de `public/` e escreva o caminho a
 * partir da barra. Ex.: `public/foto.jpg` vira "/foto.jpg".
 */

// ─── Tipos ────────────────────────────────────────────────────────────────

export type Link = { rotulo: string; url: string; icone: "github" | "linkedin" | "instagram" | "email" | "site" | "whatsapp" };

export type Experiencia = {
  empresa: string;
  cargo: string;
  /** Ex.: "Mar 2024". Vazio ("") mostra só o fim (ou "Atual"). */
  inicio: string;
  /** Deixe vazio ("") se você ainda trabalha lá — aparece "Atual". */
  fim: string;
  /** Opcional: vazio ("") esconde. */
  local: string;
  descricao: string;
  conquistas: string[];
  tecnologias: string[];
};

export type Projeto = {
  titulo: string;
  /** Uma frase curta que aparece no card. */
  resumo: string;
  /** Texto completo, aparece quando a pessoa clica no projeto. */
  descricao: string;
  /** Fotos/prints do projeto. A primeira é a capa do card, se não houver `capa`. */
  imagens: string[];
  /**
   * Opcional: imagem só para o card (4:3). Um print de site em tela larga fica
   * ilegível no card; tirado numa janela de 1024 × 768 o texto aparece maior.
   */
  capa?: string;
  /** Usado nos filtros no topo da seção. */
  categoria: string;
  tecnologias: string[];
  /** Opcional. */
  ano?: string;
  link?: string;
  codigo?: string;
  /** Projetos em destaque ocupam um card maior. */
  destaque?: boolean;
  /** Opcional: "Em desenvolvimento" para o que ainda não está no ar. */
  status?: string;
};

export type Uso = "dia-a-dia" | "projeto" | "estudando";

export const rotulosUso: Record<Uso, { texto: string; etapas: number }> = {
  "dia-a-dia": { texto: "Uso no dia a dia", etapas: 3 },
  projeto: { texto: "Já usei em projeto", etapas: 2 },
  estudando: { texto: "Estudando", etapas: 1 },
};

export type Habilidade = {
  nome: string;
  /**
   * Nome do ícone em https://simpleicons.org (o "slug", em minúsculas, sem
   * espaço). Ex.: "javascript", "react", "nextdotjs", "python". Se não
   * existir, aparecem as iniciais.
   */
  icone: string;
  /** Quanto você usa: aparece como rótulo e num medidor de 3 etapas. */
  uso: Uso;
  /** Onde você usa: aparece embaixo do medidor. */
  detalhe: string;
};

export type Curso = {
  nome: string;
  /** Opcional. */
  instituicao?: string;
  /** Opcional. */
  ano?: string;
  /** Ex.: "40h". Opcional. */
  carga?: string;
  /** Link do certificado. Opcional. */
  certificado?: string;
  /** O que você aprendeu. Com pelo menos um item, o card abre ao clicar. */
  aprendizados?: string[];
  /** Opcional: onde você usa isso hoje. Aparece embaixo da lista. */
  naPratica?: string;
};

export type Formacao = {
  curso: string;
  instituicao: string;
  /** Ex.: "2026 — atual" ou "2026 — 2028". */
  periodo: string;
  /** Mostra o selo "Em andamento". */
  emAndamento: boolean;
};

export type Competencia = {
  titulo: string;
  descricao: string;
  icone: "users" | "brain" | "rocket" | "message" | "target" | "palette" | "clock" | "lightbulb" | "megaphone";
};

export type Idioma = { nome: string; nivel: string; porcentagem: number };

export type CapacidadeIa = {
  titulo: string;
  descricao: string;
  icone: "chat" | "foto" | "json" | "regras" | "testes" | "custo" | "conteudo" | "agente";
};

/** Uma frase dita para a Lys e o que ela vira no app (a animação da seção de IA). */
export type ExemploIa = { frase: string; tipo: string; valor: string; detalhe: string };

// ─── Você ─────────────────────────────────────────────────────────────────

export const perfil = {
  nome: "Zion Bernardo",
  /** Usado no currículo em PDF. */
  nomeCompleto: "Zion Bernardo dos Santos",
  /** Usado para calcular a idade automaticamente (AAAA-MM-DD). */
  nascimento: "2008-01-09",
  cidade: "Florianópolis, SC",
  /** Endereço do site no ar. Troque se ligar um domínio próprio. */
  site: "https://zionbernardo.vercel.app",
  /**
   * Coloque sua foto em `public/foto.jpg` e escreva "/foto.jpg" aqui.
   * Vazio ("") mostra suas iniciais no lugar.
   */
  foto: "/foto.webp",
  /** Frases que vão se alternando, digitadas, no topo do site. */
  cargos: ["Desenvolvedor Web", "Analista de Infraestrutura", "Criador do Lifelyst", "IA aplicada a produtos"],
  apresentacao:
    "Crio aplicações web usando a IA como ferramenta, da ideia ao produto no ar, com foco em coisas que as pessoas usam de verdade.",
  sobre: [
    "Sou desenvolvedor web em Florianópolis e gosto de transformar ideias em produtos que as pessoas usam de verdade. Hoje sou Analista de Infraestrutura no Grupo ND e, em paralelo, toco a Nex, minha empresa de sites e sistemas de pedidos para pequenos negócios.",
    "Meu principal projeto é o Lifelyst, um organizador pessoal e familiar que construí do zero. Trabalho principalmente com TypeScript, React e Next.js, e uso agentes de IA para ir mais longe: no Lifelyst cuidei de banco de dados, APIs, pagamentos, notificações e da publicação na Play Store.",
    "Também coloco inteligência artificial em produção: a Lys, assistente do Lifelyst, entende o que você escreve, fala ou fotografa e transforma em ações no app.",
  ],
  /** Selo verde no topo do site, com o que você faz hoje. Vazio ("") esconde. */
  agora: "Analista de Infraestrutura no Grupo ND",
  /**
   * O PDF do botão "Baixar currículo". Ele é a página /curriculo impressa:
   * abra o site, vá em /curriculo, Ctrl+P → "Salvar como PDF" e substitua o
   * arquivo em `public/`. Vazio ("") esconde o botão.
   */
  curriculo: "/Curriculo-Zion-Bernardo.pdf",
  email: "zionbernardo@gmail.com",
  links: [
    { rotulo: "GitHub", url: "https://github.com/Zionbernardo99", icone: "github" },
    { rotulo: "LinkedIn", url: "https://www.linkedin.com/in/zion-bernardo/", icone: "linkedin" },
    { rotulo: "Instagram", url: "https://www.instagram.com/zionbernardo/", icone: "instagram" },
  ] satisfies Link[],
};


// ─── Onde trabalhei ───────────────────────────────────────────────────────

export const experiencias: Experiencia[] = [
  {
    empresa: "Grupo ND",
    cargo: "Analista de Infraestrutura",
    inicio: "Ago 2026",
    fim: "",
    local: "Florianópolis, SC",
    descricao: "Analista de Infraestrutura no maior grupo de comunicação de Santa Catarina.",
    conquistas: [
      "Desenvolvi o portal de vagas e o sistema de recrutamento do grupo (vagas.grupond.com.br)",
      "IA no recrutamento: parecer da entrevista, análise das vagas e resumos, com limite de custo",
    ],
    tecnologias: ["React", "Vite", "OpenAI"],
  },
  {
    empresa: "Nex Soluções Digitais",
    cargo: "Fundador",
    inicio: "",
    fim: "",
    local: "Florianópolis, SC",
    descricao: "Minha empresa: sites, cardápios digitais e sistemas de pedidos para o comércio de Florianópolis.",
    conquistas: [
      "9 lojas de demonstração no ar, em três ramos e três planos",
      "Pedidos pelo WhatsApp e Pix, agendamento e painel do lojista",
      "Atendimento presencial: visita, fotos e cadastro na loja do cliente",
    ],
    tecnologias: ["HTML", "CSS", "JavaScript", "Cloudflare Workers", "Python"],
  },
  {
    empresa: "Lifelyst",
    cargo: "Fundador & Desenvolvedor",
    inicio: "2025",
    fim: "",
    local: "Remoto",
    descricao:
      "Criação, do zero, de um organizador pessoal e familiar disponível na web e na Play Store.",
    conquistas: [
      "Arquitetura completa com Next.js, Prisma e PostgreSQL",
      "Assinaturas com Mercado Pago e programa de indicação para criadores",
      "PWA com notificações push e modo offline",
      "Lys, assistente com IA que entende texto, voz e foto de comprovante",
    ],
    tecnologias: ["Next.js", "TypeScript", "Prisma", "PostgreSQL", "Tailwind", "OpenAI"],
  },
  // Para acrescentar outra empresa, copie um bloco { ... } acima e troque os textos.
];

// ─── Projetos ─────────────────────────────────────────────────────────────

export const projetos: Projeto[] = [
  {
    titulo: "Lifelyst",
    resumo: "Organizador pessoal e familiar: seu dia inteiro em uma tela.",
    descricao:
      "Afazeres, rotina, saúde, estudos, finanças, calendário e metas num app só, com espaço compartilhado para a família. Tem a Lys, uma assistente com IA: você escreve, fala ou manda a foto de um comprovante e ela registra a despesa, a tarefa ou o compromisso. Tem assinatura paga, notificações push, funciona offline e está publicado na Google Play.",
    imagens: [
      "/projetos/lifelyst/inicio.webp",
      "/projetos/lifelyst/financas.webp",
      "/projetos/lifelyst/afazeres.webp",
      "/projetos/lifelyst/saude.webp",
      "/projetos/lifelyst/familia.webp",
      "/projetos/lifelyst/metas.webp",
    ],
    categoria: "Web & Mobile",
    tecnologias: ["Next.js 16", "React 19", "TypeScript", "Tailwind", "Prisma", "PostgreSQL", "OpenAI", "Vercel"],
    ano: "2025",
    link: "https://lifelyst.com.br",
    destaque: true,
  },
  {
    titulo: "Vagas Grupo ND",
    resumo: "Portal de vagas e sistema de recrutamento com IA para o maior grupo de comunicação de Santa Catarina.",
    descricao:
      "Portal de vagas das 11 marcas do Grupo ND, como NDTV e ND+, com o sistema de recrutamento do RH por trás. O candidato filtra as vagas por área, cidade e modelo de trabalho, se candidata, acompanha cada etapa pelo painel dele e entra no banco de talentos. O RH conduz cada vaga em seis etapas, da triagem à contratação: agenda entrevistas que entram direto no Google Agenda, manda mensagens a partir de modelos prontos, abre a admissão de quem foi contratado e acompanha os relatórios, com acessos diferentes para administração, RH e gestor. A IA escreve o rascunho do parecer a partir da transcrição da entrevista, resume as recomendações, avalia o texto da vaga, ajuda na busca do banco de talentos e resume as pesquisas de satisfação. Antes de chamar a IA, o portal tira CPF, email e telefone do texto e estima o custo de cada uso, com limite por pessoa, por dia e por mês. As vagas publicadas vão sozinhas para o Google Empregos, e uma tela traz as vagas e o banco de talentos da Gupy, sem redigitar.",
    capa: "/projetos/grupo-nd/capa-v3.webp",
    imagens: [
      "/projetos/grupo-nd/inicio-v3.webp",
      "/projetos/grupo-nd/oportunidades-v3.webp",
      "/projetos/grupo-nd/valores-v3.webp",
      "/projetos/grupo-nd/vagas-v3.webp",
      "/projetos/grupo-nd/vaga-v3.webp",
      "/projetos/grupo-nd/veiculos-v3.webp",
      "/projetos/grupo-nd/banco-v3.webp",
    ],
    categoria: "Web",
    tecnologias: ["React", "Vite", "OpenAI", "Google Agenda"],
    ano: "2026",
    link: "https://vagas.grupond.com.br/",
  },
  {
    titulo: "Garage405",
    resumo: "Site, agenda online e sistema de gestão de uma estética automotiva em Florianópolis.",
    descricao:
      "Projeto para a Garage405, estética automotiva do Campeche, em Florianópolis. No site, o cliente vê os pacotes com o preço por tipo de carro e por cilindrada da moto, monta um orçamento em 30 segundos e pede o agendamento, que confere na hora os horários livres, os dias fechados e os serviços que ocupam mais de um dia. A equipe trabalha num painel com login, verificação em duas etapas e permissões por área: agenda, atendimentos, orçamentos em PDF prontos para mandar no WhatsApp, financeiro, clientes, fotos da galeria e textos do site. A segurança fica no próprio banco, com regras de acesso em todas as tabelas e testes de permissão, e o site segue a LGPD, com política de privacidade, backup pelo painel e exclusão dos dados de um cliente quando ele pede.",
    capa: "/projetos/garage405/capa.webp",
    imagens: [
      "/projetos/garage405/inicio.webp",
      "/projetos/garage405/pacotes.webp",
      "/projetos/garage405/orcamento.webp",
      "/projetos/garage405/motos.webp",
      "/projetos/garage405/estudio.webp",
      "/projetos/garage405/espaco.webp",
    ],
    categoria: "Web",
    tecnologias: ["JavaScript", "Vite", "Supabase", "PostgreSQL", "jsPDF", "Netlify"],
    ano: "2026",
    link: "https://garage405.netlify.app/",
  },
  {
    titulo: "ADON07 Motos",
    resumo: "Site e app de gestão de uma locadora de motos para entregadores do ABC Paulista.",
    descricao:
      "Site da ADON07 Motos, locadora de motos para motoboys e entregadores de aplicativo do ABC Paulista. O visitante compara os planos e o preço de cada moto, calcula num simulador quanto pode ganhar por semana e chama a empresa no WhatsApp com a mensagem pronta, inclusive pelo pré cadastro, que não guarda nenhum dado no site. O dono muda preços, motos, planos, textos e perguntas frequentes num painel com login e vídeo tutorial, e se o banco não responder o site continua no ar com os dados de reserva. Também fiz a demonstração de um aplicativo instalável com dois perfis: o proprietário acompanha cobranças, contratos, quilometragem, revisões e despesas da frota, e o locatário vê a moto e as faturas com Pix e manda a foto do painel com a quilometragem.",
    capa: "/projetos/adon07/capa.webp",
    imagens: [
      "/projetos/adon07/inicio.webp",
      "/projetos/adon07/planos.webp",
      "/projetos/adon07/simulador.webp",
      "/projetos/adon07/motos.webp",
      "/projetos/adon07/app-celular.webp",
      "/projetos/adon07/app-visao-geral.webp",
      "/projetos/adon07/app-cobrancas.webp",
      "/projetos/adon07/app-revisoes.webp",
    ],
    categoria: "Web & Mobile",
    tecnologias: ["HTML", "CSS", "JavaScript", "Supabase", "PWA", "Cloudflare Pages"],
    ano: "2026",
    link: "https://adon07-motos-previa.pages.dev/",
  },
  {
    titulo: "Nex Soluções Digitais",
    resumo: "Minha empresa: sites, cardápios digitais e pedidos online para o comércio de Florianópolis.",
    descricao:
      "Site próprio, catálogo ou cardápio digital e sistema de pedidos para lojas, restaurantes, salões, oficinas e clínicas, sem comissão de aplicativo. O site tem 9 demonstrações no ar: uma pizzaria, um salão e um mercadinho, cada um nos planos Básico, Intermediário e Avançado, com carrinho, pedido pelo WhatsApp, Pix, agendamento, QR Code na mesa e painel do lojista. Para a própria empresa, fiz também um CRM com a prospecção, as vendas parceladas e os prazos de cada projeto, que eu consulto e atualizo conversando com o Claude por um conector.",
    capa: "/projetos/nex/capa.webp",
    imagens: [
      "/projetos/nex/inicio.webp",
      "/projetos/nex/galeria.webp",
      "/projetos/nex/restaurante.webp",
      "/projetos/nex/salao.webp",
      "/projetos/nex/mercado.webp",
    ],
    categoria: "Web",
    tecnologias: ["HTML", "CSS", "JavaScript", "Cloudflare Workers", "Python"],
    link: "https://nexsolucoesdigitais.com.br/",
  },
  {
    titulo: "Bot Project DeadZone",
    resumo: "Bot de Discord da comunidade brasileira do jogo Project DeadZone, no ar 24/7.",
    descricao:
      "Bot que desenvolvi do zero para o Project DeadZone Brasil, servidor oficial da comunidade brasileira desse jogo de sobrevivência zumbi para celular. A staff atende os membros por tickets com formulário e canal privado, os jogadores criam salas de voz próprias, entram nos sorteios e recebem os anúncios das atualizações do jogo, e quem joga de outros países conversa com a comunidade traduzindo qualquer mensagem com uma reação de bandeira. São 9 comandos em 8 módulos, com banco SQLite e migrações versionadas. Quando reinicia, o bot fecha tickets órfãos, apaga salas vazias e encerra sorteios vencidos sozinho, e roda 24/7 com cerca de 35 MB de RAM numa hospedagem gratuita.",
    capa: "/projetos/bot-deadzone/capa.webp",
    imagens: [
      "/projetos/bot-deadzone/guia.webp",
      "/projetos/bot-deadzone/anuncio.webp",
      "/projetos/bot-deadzone/mensagens.webp",
      "/projetos/bot-deadzone/visao-geral.webp",
    ],
    categoria: "Bot",
    tecnologias: ["Node.js 22", "JavaScript", "discord.js v14", "SQLite", "Google Tradutor", "Discloud"],
    ano: "2026",
  },
  {
    titulo: "Legado",
    resumo: "App privado para a família guardar histórias, receitas e a árvore genealógica.",
    descricao:
      "Aplicativo que estou construindo para a minha família guardar a própria história. Cada pessoa entra por convite, cadastra os parentes numa árvore genealógica com zoom, busca e ramos que abrem e fecham, e registra relatos e receitas com fotos, documentos e gravações de voz, que viram texto por transcrição e passam por revisão antes de publicar. Tudo é privado por padrão: quem escreve escolhe quem lê. As memórias aparecem num mural e numa linha do tempo por ano. O código é um monorepo com a interface em React, a API em Fastify, um worker para a fila de transcrição e o banco em PostgreSQL.",
    imagens: ["/projetos/legado/capa.webp"],
    categoria: "Web",
    tecnologias: ["React", "TypeScript", "Material UI", "Fastify", "PostgreSQL", "Drizzle", "OpenAI"],
    ano: "2026",
    status: "Em desenvolvimento",
  },
  {
    titulo: "Nina Memories",
    resumo: "Loja online de ímãs de fotos personalizados, com painel de produção.",
    descricao:
      "Loja da Nina Memories, que transforma fotos do celular em ímãs de 6,3 × 6,3 cm. O cliente escolhe o pacote, tira ou escolhe as fotos, ajusta o recorte quadrado com o dedo, preenche o endereço pelo CEP e paga com Pix ou cartão pelo Mercado Pago. No painel de produção, cada pedido segue uma esteira do pagamento à entrega, e o sistema monta a folha A4 de impressão em 300 dpi no molde do ímã, cota e compra o frete pelo Melhor Envio e pode melhorar a foto com IA, que só vai para a impressão depois de aprovada. O servidor é em Node.js puro, sem nenhuma dependência.",
    capa: "/projetos/nina/capa.webp",
    imagens: [
      "/projetos/nina/inicio.webp",
      "/projetos/nina/loja.webp",
      "/projetos/nina/passos.webp",
      "/projetos/nina/momentos.webp",
      "/projetos/nina/eventos.webp",
      "/projetos/nina/pacotes.webp",
    ],
    categoria: "Web",
    tecnologias: ["Node.js", "JavaScript", "Mercado Pago", "Melhor Envio", "OpenAI"],
    ano: "2026",
    status: "Em desenvolvimento",
  },
];

// ─── Linguagens e ferramentas ─────────────────────────────────────────────

/**
 * Sem porcentagem: "92%" não tem régua e vira pergunta difícil em entrevista.
 * Cada linguagem diz o quanto você usa e onde — o que qualquer pessoa pode
 * conferir nos seus projetos.
 */
export const linguagens: Habilidade[] = [
  { nome: "TypeScript", icone: "typescript", uso: "dia-a-dia", detalhe: "Lifelyst e este portfólio" },
  { nome: "React", icone: "react", uso: "dia-a-dia", detalhe: "Telas do Lifelyst e deste site" },
  { nome: "Next.js", icone: "nextdotjs", uso: "dia-a-dia", detalhe: "Lifelyst e este portfólio" },
  { nome: "JavaScript", icone: "javascript", uso: "dia-a-dia", detalhe: "Sites da Nex, da Garage405 e da ADON07" },
  { nome: "HTML", icone: "html5", uso: "dia-a-dia", detalhe: "Sites da Nex e do Grupo ND" },
  { nome: "CSS", icone: "css", uso: "dia-a-dia", detalhe: "Tailwind no Lifelyst, CSS puro na Nex" },
  { nome: "Node.js", icone: "nodedotjs", uso: "projeto", detalhe: "APIs do Lifelyst, o bot do Discord e a loja da Nina" },
  { nome: "SQL · PostgreSQL", icone: "postgresql", uso: "projeto", detalhe: "PostgreSQL no Lifelyst e no Supabase, SQLite no bot" },
  { nome: "Python", icone: "python", uso: "estudando", detalhe: "Scripts da Nex" },
];

/** Aparecem na faixa que desliza sozinha. */
export const ferramentas = [
  { nome: "Tailwind CSS", icone: "tailwindcss" },
  { nome: "Prisma", icone: "prisma" },
  { nome: "Zod", icone: "zod" },
  { nome: "Git", icone: "git" },
  { nome: "GitHub", icone: "github" },
  { nome: "Vercel", icone: "vercel" },
  { nome: "Cloudflare", icone: "cloudflare" },
  { nome: "Vite", icone: "vite" },
  { nome: "discord.js", icone: "discorddotjs" },
  { nome: "SQLite", icone: "sqlite" },
  { nome: "Supabase", icone: "supabase" },
  { nome: "Fastify", icone: "fastify" },
  { nome: "Netlify", icone: "netlify" },
  { nome: "Google Play", icone: "googleplay" },
  { nome: "Mercado Pago", icone: "mercadopago" },
  { nome: "Claude Code", icone: "claude" },
  { nome: "Django", icone: "django" },
  { nome: "Google Ads", icone: "googleads" },
  { nome: "Power BI", icone: "powerbi" },
];

// ─── Inteligência artificial ──────────────────────────────────────────────

export const ia = {
  resumo:
    "Não é só usar o ChatGPT: eu construo produtos com IA. No Lifelyst, a Lys entende texto, voz e foto e vira ação no app, com saída validada, testes automáticos e custo sob controle.",
  /** Frases que a animação vai "digitando" para a Lys. */
  exemplos: [
    { frase: "gastei 48 no mercado no pix", tipo: "Despesa", valor: "R$ 48,00", detalhe: "Mercado · Pix" },
    { frase: "dentista quinta às 15h", tipo: "Compromisso", valor: "Quinta, 15:00", detalhe: "Dentista" },
    { frase: "comprei um tênis de 600 em 3x", tipo: "Parcelado", valor: "3× R$ 200,00", detalhe: "Tênis · Compras" },
    { frase: "bebi dois copos de água", tipo: "Água", valor: "+ 500 ml", detalhe: "Saúde · hoje" },
  ] satisfies ExemploIa[],
  capacidades: [
    {
      titulo: "Assistente em linguagem natural",
      descricao: "A Lys transforma uma frase, digitada ou falada, em despesa, tarefa, evento, meta ou relatório.",
      icone: "chat",
    },
    {
      titulo: "Leitura de comprovantes",
      descricao: "Manda a foto do recibo e a IA lê valor, loja e data para criar a despesa sozinha.",
      icone: "foto",
    },
    {
      titulo: "Saída estruturada",
      descricao: "O modelo responde em JSON, conferido com Zod. As contas ficam com o banco, nunca com a IA.",
      icone: "json",
    },
    {
      titulo: "Regras antes do modelo",
      descricao: "Saudações, correções e perguntas simples se resolvem no código, sem gastar uma chamada.",
      icone: "regras",
    },
    {
      titulo: "IA testada",
      descricao: "≈ 160 frases de teste, placar de acertos contra o provedor e testes no navegador.",
      icone: "testes",
    },
    {
      titulo: "Custo sob controle",
      descricao: "Cada chamada registrada com o preço do modelo, limite por plano e alerta de crédito.",
      icone: "custo",
    },
    {
      titulo: "Conteúdo automático",
      descricao: "Todo dia a IA pesquisa tendências na web e escreve posts para o Instagram, que eu aprovo.",
      icone: "conteudo",
    },
    {
      titulo: "Programo com agentes",
      descricao: "Uso agentes de IA, como o Claude Code, no dia a dia, e reviso tudo o que eles escrevem.",
      icone: "agente",
    },
  ] satisfies CapacidadeIa[],
  tecnicas: [
    "OpenAI · GPT-5",
    "Anthropic · Claude",
    "Google Gemini",
    "Engenharia de prompt",
    "JSON + Zod",
    "Visão (imagens)",
    "Voz no navegador",
    "Busca na web",
    "Adaptador multiprovedor",
  ],
};

// ─── Cursos e certificados ────────────────────────────────────────────────

/**
 * Faculdade, técnico etc. Vazio esconde o cartão no site e o bloco no
 * currículo. Exemplo:
 * { curso: "Análise e Desenvolvimento de Sistemas", instituicao: "Universidade Estácio", periodo: "2027 — atual", emAndamento: true },
 */
export const formacao: Formacao[] = [];

export const cursos: Curso[] = [
  {
    nome: "Administrando Banco de Dados",
    instituicao: "Fundação Bradesco",
    ano: "2026",
    certificado: "https://lms.ev.org.br/mpls/Web/Lms/Student/PrintCertificateContent.aspx?uid=13774278&p=VMRDQf3OpXiw028RhOMcvgY8lvVBcd7P",
    aprendizados: [
      "O papel do administrador de banco de dados e as outras funções que cuidam dos dados numa empresa",
      "Modelos de dados, SQL, esquemas, instâncias e tabelas",
      "Arquitetura de um Sistema Gerenciador de Banco de Dados (SGBD)",
      "Gerenciamento e manutenção de sistemas de dados",
      "Procedimentos administrativos do dia a dia de um banco de dados",
      "Os tipos de banco de dados mais usados e quais servem para cada porte de empresa",
    ],
    naPratica: "Uso no Lifelyst, que guarda os dados das famílias num PostgreSQL com Prisma.",
  },
  {
    nome: "FluêncIA em Inteligência Artificial",
    instituicao: "Fundação Bradesco",
    ano: "2026",
    certificado: "https://lms.ev.org.br/mpls/Web/Lms/Student/PrintCertificateContent.aspx?uid=13774278&p=VMRDQf3OpXjnQFnl7xwDMAz%252feKTDkqCB",
    aprendizados: [
      "O que é inteligência artificial e o que é IA generativa",
      "Como as buscas online evoluíram até as respostas geradas por IA",
      "Como ser mais produtivo usando o Bing Chat",
      "Ética em inteligência artificial",
      "Como usar o Copilot da Microsoft no dia a dia",
    ],
    naPratica: "Uso agentes de IA todo dia para programar, e criei a Lys, a assistente com IA do Lifelyst.",
  },
  {
    nome: "Fundamentos de TI: Hardware e Software",
    instituicao: "Fundação Bradesco",
    ano: "2026",
    certificado: "https://lms.ev.org.br/mpls/Web/Lms/Student/PrintCertificateContent.aspx?uid=13774278&p=VMRDQf3OpXgZAwdtGtTudSD2taSSRrzn",
    aprendizados: [
      "Como a computação evoluiu, dos primeiros computadores aos de hoje",
      "Como o computador representa e guarda informação: bits, bytes e sistemas de numeração",
      "Os componentes de um computador: processador, memória, armazenamento e periféricos",
      "A diferença entre hardware, software e sistema operacional, e o papel de cada um",
      "Noções de segurança da informação para o dia a dia",
    ],
    naPratica: "Base para o meu trabalho como Analista de Infraestrutura no Grupo ND.",
  },
  {
    nome: "Inteligência Artificial para Estudantes",
    instituicao: "Fundação Bradesco",
    ano: "2026",
    certificado: "https://lms.ev.org.br/mpls/Web/Lms/Student/PrintCertificateContent.aspx?uid=13774278&p=VMRDQf3OpXgqLzJAUlPgz6T15MMHdZ5F",
    aprendizados: [
      "O que é o Copilot e como usar a IA como assistente de estudos",
      "Pesquisa acadêmica e análise de textos e artigos com IA",
      "Como se preparar para provas e organizar os estudos com IA",
      "Simular situações da profissão e resolver problemas com ajuda da IA",
      "Como fazer uma pesquisa de mercado com IA",
      "Como aprender e praticar idiomas com IA",
    ],
  },
  {
    nome: "IA na Prática: Como Dados bem Estruturados fazem a Diferença",
    instituicao: "Fundação Bradesco",
    ano: "2026",
    certificado: "https://lms.ev.org.br/mpls/Web/Lms/Student/PrintCertificateContent.aspx?uid=13774278&p=VMRDQf3OpXgzCWsNutU4hIKGVrqkuutk",
    aprendizados: [
      "Conceitos de banco de dados, dados semânticos e modelos semânticos",
      "A diferença entre dados sintéticos e dados reais",
      "Como preparar dados para agentes e sistemas orientados por IA",
      "Arquitetura Medallion: as camadas bronze, prata e ouro",
      "Data Lakehouse e o Microsoft Fabric, a plataforma de dados da Microsoft para IA",
      "Estudo de caso real: como a Operation Smile usa dados para decidir melhor",
    ],
    naPratica: "É o que faço na Lys: ela devolve os dados num formato fixo, validado antes de salvar no app.",
  },
];

// ─── Outras competências ──────────────────────────────────────────────────

export const competencias: Competencia[] = [
  { titulo: "Visão de produto", descricao: "Penso no problema de quem usa antes de pensar no código.", icone: "target" },
  { titulo: "Autonomia e dedicação", descricao: "Levo um projeto da ideia à loja de aplicativos, com responsabilidade do início ao fim.", icone: "rocket" },
  { titulo: "Aprendizado rápido", descricao: "Estudo a documentação e coloco em prática no mesmo dia.", icone: "brain" },
  { titulo: "Comunicação e equipe", descricao: "Explico decisões técnicas para quem não é da área e gosto de dividir o que sei.", icone: "users" },
  { titulo: "Design de interface", descricao: "Cuido do visual e da experiência, não só da lógica.", icone: "palette" },
  { titulo: "Marketing digital", descricao: "Google Ads e anúncios nas redes sociais: sei levar gente até o produto.", icone: "megaphone" },
];

export const idiomas: Idioma[] = [
  { nome: "Português", nivel: "Fluente", porcentagem: 100 },
  { nome: "Inglês", nivel: "Intermediário · estudando", porcentagem: 60 },
];

// ─── Números da seção "Sobre" ─────────────────────────────────────────────

/** Os que saem das listas acima se atualizam sozinhos. */
const noAr = projetos.filter((p) => !p.status).length;

export const numeros = [
  { valor: 2, sufixo: "", rotulo: "anos programando" },
  { valor: noAr, sufixo: "", rotulo: noAr === 1 ? "projeto no ar" : "projetos no ar" },
  { valor: cursos.length, sufixo: "", rotulo: cursos.length === 1 ? "curso concluído" : "cursos concluídos" },
  { valor: linguagens.length + ferramentas.length, sufixo: "", rotulo: "tecnologias" },
];
