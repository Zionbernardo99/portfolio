import { CalendarRange, FolderKanban, HardDrive, LayoutDashboard, Lightbulb, ListTodo, LogOut, Server, Timer, Wallet } from "lucide-react";
import Link from "next/link";
import { Relogio } from "@/components/painel/relogio";
import { cronometroRodando } from "@/painel/tempo";
import { LogoProjeto, LogoServico } from "@/components/painel/logo";
import { Busca } from "@/components/painel/busca";
import { Navegacao, type ItemMenu } from "@/components/painel/navegacao";
import { iconeMarca } from "@/lib/icones";
import { logosProjetos, numerosGerais } from "@/painel/dados";
import { exigirDono } from "@/painel/sessao";

function Claude() {
  const i = iconeMarca("claude");
  return i ? (
    <svg viewBox="0 0 24 24" className="size-4" fill={i.cor} aria-hidden>
      <path d={i.path} />
    </svg>
  ) : null;
}

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const sessao = await exigirDono();
  const [n, projetos, rodando] = await Promise.all([numerosGerais(), logosProjetos(), cronometroRodando()]);
  // Logo de cada projeto para a busca rápida (a busca roda no navegador).
  const logos = Object.fromEntries(projetos.map((p) => [p.slug, <LogoProjeto key={p.slug} logo={p.logo} nome={p.nome} tamanho={24} />]));
  const itens: ItemMenu[] = [
    { href: "/painel", texto: "Visão geral", icone: <LayoutDashboard className="size-4" /> },
    { href: "/painel/projetos", texto: "Projetos", icone: <FolderKanban className="size-4" /> },
    { href: "/painel/pendencias", texto: "Pendências", icone: <ListTodo className="size-4" />, numero: n.abertas },
    { href: "/painel/faturamento", texto: "Faturamento", icone: <Wallet className="size-4" />, numero: n.a_receber_atrasados },
    { href: "/painel/tempo", texto: "Tempo", icone: <Timer className="size-4" /> },
    { href: "/painel/ideias", texto: "Ideias", icone: <Lightbulb className="size-4" />, numero: n.ideias_novas },
    { href: "/painel/resumos", texto: "Resumo semanal", icone: <CalendarRange className="size-4" /> },
    { href: "/painel/repositorios", texto: "Repositórios", icone: <LogoServico provedor="github" tamanho={20} /> },
    { href: "/painel/vps", texto: "VPS", icone: <HardDrive className="size-4" />, numero: n.vps_alertas },
    { href: "/painel/infraestrutura", texto: "Hospedagem e bancos", icone: <Server className="size-4" /> },
    { href: "/painel/conector", texto: "Claude", icone: <Claude /> },
  ];
  const rodape = (
    <>
    {rodando && (
      <Link
        href={`/painel/projetos/${rodando.projeto_slug}#tempo`}
        className="pn-apertar mb-2 flex items-center gap-2.5 rounded-xl border border-emerald-400/25 bg-emerald-400/[0.06] px-3 py-2 text-sm"
        title="Cronômetro ligado"
      >
        <span className="pn-ponto-vivo size-2 shrink-0 rounded-full bg-emerald-400" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-suave">{rodando.projeto_nome}</span>
        <Relogio inicio={String(rodando.inicio)} className="text-texto" />
      </Link>
    )}
    <div className="flex items-center gap-3 rounded-xl border border-borda p-2.5">
      {sessao.avatar && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={sessao.avatar} alt="" width={32} height={32} className="size-8 rounded-full" />
      )}
      <span className="flex-1 truncate text-sm text-suave">{sessao.login}</span>
      <form action="/api/painel/sair" method="post">
        <button type="submit" className="pn-apertar grid size-8 place-items-center rounded-lg text-suave hover:bg-white/[0.06] hover:text-texto" aria-label="Sair" title="Sair">
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
    </>
  );
  return (
    <div className="lg:flex">
      <Navegacao itens={itens} rodape={rodape} />
      <Busca logos={logos} />
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:py-10">
        <div className="pn-conteudo mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
