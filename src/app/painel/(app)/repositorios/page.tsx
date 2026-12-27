import Link from "next/link";
import { Lock, Plus } from "lucide-react";
import { atualizarServicos, projetoDoRepo } from "@/app/painel/acoes";
import { Enviar } from "@/components/painel/cliente";
import { corDoNome, coresDoProjeto, LogoProjeto, LogoServico } from "@/components/painel/logo";
import { ProjetoDoRecurso, type Ligacao, type ProjetoCurto } from "@/components/painel/recurso";
import { AvisoChave } from "@/components/painel/aviso-chave";
import { CaixaMarca } from "@/components/painel/secao";
import { botaoPequeno, botaoSecundario, Estado, quando, Subtitulo, Titulo, Vazio } from "@/components/painel/ui";
import { listarProjetos, listarVinculos } from "@/painel/dados";
import { lerGithub, type Recurso } from "@/painel/servicos";

export const dynamic = "force-dynamic";

// Cores de linguagem do próprio GitHub (linguist).
const corLinguagem: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572a5",
  HTML: "#e34c26",
  CSS: "#663399",
  Dart: "#00b4ab",
  Kotlin: "#a97bff",
  Java: "#b07219",
  PHP: "#4f5d95",
  Shell: "#89e051",
  Vue: "#41b883",
  Svelte: "#ff3e00",
  Go: "#00add8",
  Rust: "#dea584",
  "C#": "#178600",
  Lua: "#000080",
  Astro: "#ff5a03",
};

// O cartão inteiro vira link (o ::after cobre o cartão); botões ficam por cima.
const linkCartao =
  "after:absolute after:inset-0 after:z-[1] after:rounded-2xl after:content-[''] outline-none focus-visible:after:ring-2 focus-visible:after:ring-violet-400/60";
const porCima = "relative z-[2]";

function NoGithub({ id }: { id: string }) {
  return (
    <a
      href={`https://github.com/${id}`}
      target="_blank"
      rel="noopener noreferrer"
      title="Abrir no GitHub"
      aria-label={`Abrir ${id} no GitHub`}
      className={`${porCima} shrink-0 rounded-[28%] opacity-70 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-violet-400/60`}
    >
      <LogoServico provedor="github" tamanho={24} />
    </a>
  );
}

const grade = "grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3";

export default async function Repositorios() {
  const [g, vinculos, projetos] = await Promise.all([lerGithub(), listarVinculos(), listarProjetos({ incluirArquivados: true })]);
  const lista: ProjetoCurto[] = projetos.map((p) => ({ slug: p.slug, nome: p.nome, logo: p.logo }));
  const coresDe = new Map(projetos.map((p) => [p.slug, coresDoProjeto(p)]));
  const parados = new Set(projetos.filter((p) => p.situacao === "pausado").map((p) => p.slug));
  const ligados = vinculos.filter((v) => v.provedor === "github");
  const ligacao = (id: string): Ligacao => {
    const v = ligados.find((x) => x.recurso_id.toLowerCase() === id.toLowerCase());
    return v ? { projeto: { slug: v.projeto_slug, nome: v.projeto_nome, logo: v.projeto_logo }, direto: true } : null;
  };
  const leu = g.configurado && !g.erro;
  const fora = g.itens.filter((r) => !ligacao(r.id));
  const dentro = g.itens.filter((r) => ligacao(r.id));
  const naoVistos = ligados.filter((v) => !g.itens.some((r) => r.id.toLowerCase() === v.recurso_id.toLowerCase()));

  const Repo = ({ r }: { r: Recurso }) => {
    const l = ligacao(r.id);
    const [dono] = r.id.split("/");
    return (
      <CaixaMarca
        cores={l ? (coresDe.get(l.projeto.slug) ?? [corDoNome(l.projeto.nome)]) : [corDoNome(r.nome)]}
        desligado={!!l && parados.has(l.projeto.slug)}
        className="flex flex-col gap-4 p-5">
        <div className="flex items-start gap-3">
          <span className="pn-vivo-logo">
            <LogoProjeto logo={l?.projeto.logo} nome={l?.projeto.nome ?? r.nome} tamanho={44} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2">
              {l ? (
                <Link href={`/painel/projetos/${l.projeto.slug}`} title={`Ver ${l.projeto.nome}`} className={`truncate font-display font-semibold text-texto ${linkCartao}`}>
                  {r.nome}
                </Link>
              ) : (
                <a href={r.painelUrl} target="_blank" rel="noopener noreferrer" className="truncate font-display font-semibold text-texto hover:underline">
                  {r.nome}
                </a>
              )}
              {r.privado && <Lock className="size-3 shrink-0 text-apagado" aria-label="Privado" />}
            </p>
            <p className="truncate text-xs text-apagado">
              {dono} · push {quando(r.atualizadoEm)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {r.estado && <Estado tom={r.tom}>{r.estado}</Estado>}
            <NoGithub id={r.id} />
          </div>
        </div>
        <p className="line-clamp-2 min-h-10 text-sm text-suave">{r.descricao || <span className="text-apagado">Sem descrição no GitHub.</span>}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-borda pt-3">
          <span className="flex items-center gap-1.5 text-xs text-suave">
            {r.linguagem ? (
              <>
                <span className="size-2.5 rounded-full" style={{ background: corLinguagem[r.linguagem] ?? "#a1a1aa" }} aria-hidden />
                {r.linguagem}
              </>
            ) : (
              <span className="text-apagado">{r.privado ? "Privado" : "Público"}</span>
            )}
          </span>
          <div className={`${porCima} flex items-center gap-2`}>
            <ProjetoDoRecurso ligacao={l} provedor="github" recurso={r.id} nome={r.nome} projetos={lista} />
            {!l && (
              <form action={projetoDoRepo}>
                <input type="hidden" name="repo" value={r.id} />
                <input type="hidden" name="nome" value={r.nome} />
                <input type="hidden" name="descricao" value={r.descricao ?? ""} />
                <input type="hidden" name="site" value={r.url ?? ""} />
                <Enviar className={botaoPequeno} pendente="Criando…">
                  <Plus className="size-3" /> Criar projeto
                </Enviar>
              </form>
            )}
          </div>
        </div>
      </CaixaMarca>
    );
  };

  /** Repositório que está ligado a um projeto mas que o painel não conseguiu ler. */
  const SoLigado = ({ v }: { v: (typeof ligados)[number] }) => (
    <CaixaMarca cores={coresDe.get(v.projeto_slug) ?? [corDoNome(v.projeto_nome)]} desligado={parados.has(v.projeto_slug)} className="flex items-center gap-3 p-4">
      <span className="pn-vivo-logo">
        <LogoProjeto logo={v.projeto_logo} nome={v.projeto_nome} tamanho={40} />
      </span>
      <div className="min-w-0 flex-1">
        <Link href={`/painel/projetos/${v.projeto_slug}`} title={`Ver ${v.projeto_nome}`} className={`block truncate font-mono text-sm text-texto ${linkCartao}`}>
          {v.recurso_id}
        </Link>
        <p className="truncate text-xs text-apagado">{v.projeto_nome}</p>
      </div>
      <NoGithub id={v.recurso_id} />
    </CaixaMarca>
  );

  return (
    <>
      <Titulo
        sub={leu ? `${g.itens.length} repositórios · ${dentro.length} no painel · ${fora.length} fora` : `${ligados.length} repositórios ligados aos projetos`}
        acao={
          <form action={atualizarServicos}>
            <Enviar className={botaoSecundario} pendente="Atualizando…">
              Atualizar
            </Enviar>
          </form>
        }
      >
        <span className="flex items-center gap-3">
          <LogoServico provedor="github" tamanho={36} /> Repositórios
        </span>
      </Titulo>

      {!leu ? (
        <div className="space-y-8">
          <AvisoChave provedor="github" erro={g.erro} />
          <section>
            <Subtitulo>Ligados aos projetos ({ligados.length})</Subtitulo>
            <p className="-mt-1 mb-4 text-xs text-suave">Com a chave, aparecem aqui todos os seus repositórios, com descrição, linguagem e último push.</p>
            {ligados.length ? (
              <ul className={grade}>
                {ligados.map((v) => (
                  <SoLigado key={v.id} v={v} />
                ))}
              </ul>
            ) : (
              <Vazio>Nenhum repositório ligado ainda.</Vazio>
            )}
          </section>
        </div>
      ) : (
        <div className="space-y-10">
          <section>
            <Subtitulo>Ainda não estão no painel ({fora.length})</Subtitulo>
            {fora.length ? (
              <ul className={grade}>
                {fora.map((r) => (
                  <Repo key={r.id} r={r} />
                ))}
              </ul>
            ) : (
              <Vazio>Todos os repositórios já estão em algum projeto.</Vazio>
            )}
          </section>
          <section>
            <Subtitulo>Já estão no painel ({dentro.length})</Subtitulo>
            {dentro.length ? (
              <ul className={grade}>
                {dentro.map((r) => (
                  <Repo key={r.id} r={r} />
                ))}
              </ul>
            ) : (
              <Vazio>Nenhum ainda.</Vazio>
            )}
          </section>
          {naoVistos.length > 0 && (
            <section>
              <Subtitulo>Ligados, mas a chave não alcança ({naoVistos.length})</Subtitulo>
              <p className="-mt-1 mb-4 text-xs text-suave">
                A chave do painel só enxerga os repositórios da sua conta. Os de outra conta (de quem te convidou) continuam ligados ao projeto normalmente, só não mostram descrição e último push.
              </p>
              <ul className={grade}>
                {naoVistos.map((v) => (
                  <SoLigado key={v.id} v={v} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
