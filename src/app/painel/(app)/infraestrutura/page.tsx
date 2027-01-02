import { ExternalLink, Globe } from "lucide-react";
import { atualizarServicos } from "@/app/painel/acoes";
import { AvisoChave } from "@/components/painel/aviso-chave";
import { Enviar } from "@/components/painel/cliente";
import { LogoServico, nomeDoServico } from "@/components/painel/logo";
import { ProjetoDoRecurso, type Ligacao, type ProjetoCurto } from "@/components/painel/recurso";
import { ListaSites, type LinhaSite } from "@/components/painel/sites";
import { botaoSecundario, Cartao, Estado, quando, Titulo, Vazio } from "@/components/painel/ui";
import { listarProjetos, listarVinculos } from "@/painel/dados";
import { lerTudo, type Leitura, type Recurso } from "@/painel/servicos";
import { historicoSites, semBarra, ultimaLeitura } from "@/painel/vps";

export const dynamic = "force-dynamic";

const descricao = {
  vercel: "Sites e apps",
  netlify: "Sites",
  cloudflare: "Pages, Workers e domínios",
  supabase: "Bancos Postgres, login e arquivos",
  neon: "Bancos Postgres",
} as const;

export default async function Infraestrutura() {
  const [tudo, vinculos, projetos, vps, historico] = await Promise.all([
    lerTudo(),
    listarVinculos(),
    listarProjetos({ incluirArquivados: true }),
    ultimaLeitura(),
    historicoSites(),
  ]);
  // Os mesmos sites que o medidor da VPS confere (sitesParaMedir).
  const medidos = vps?.dados.sites;
  const sites: LinhaSite[] = projetos
    .filter((p) => p.site_url?.startsWith("https://") && p.tipo !== "trabalho" && p.situacao !== "arquivado")
    .map((p) => ({
      url: p.site_url!,
      nome: p.nome,
      logo: p.logo,
      slug: p.slug,
      site: medidos?.find((m) => semBarra(m.url) === semBarra(p.site_url!)),
      historico: historico.get(semBarra(p.site_url!)),
    }));
  const lista: ProjetoCurto[] = projetos.map((p) => ({ slug: p.slug, nome: p.nome, logo: p.logo }));
  const porRepo = new Map(
    vinculos.filter((v) => v.provedor === "github").map((v) => [v.recurso_id.toLowerCase(), v]),
  );

  const ligacao = (r: Recurso): Ligacao => {
    const v = vinculos.find((x) => x.provedor === r.provedor && x.recurso_id === r.id);
    if (v) return { projeto: { slug: v.projeto_slug, nome: v.projeto_nome, logo: v.projeto_logo }, direto: true };
    const g = r.repo ? porRepo.get(r.repo.toLowerCase()) : undefined;
    if (g) return { projeto: { slug: g.projeto_slug, nome: g.projeto_nome, logo: g.projeto_logo }, direto: false };
    return null;
  };

  const leituras = Object.entries(tudo) as [keyof typeof descricao, Leitura][];
  const total = leituras.reduce((n, [, l]) => n + l.itens.length, 0);
  const comProblema = leituras.flatMap(([, l]) => l.itens).filter((r) => r.tom === "erro" || r.tom === "alerta");

  return (
    <>
      <Titulo
        sub={`${total} recursos em ${leituras.filter(([, l]) => l.configurado).length} de 5 serviços${comProblema.length ? ` · ${comProblema.length} pedindo atenção` : ""}`}
        acao={
          <form action={atualizarServicos}>
            <Enviar className={botaoSecundario} pendente="Atualizando…">
              Atualizar agora
            </Enviar>
          </form>
        }
      >
        Hospedagem e bancos
      </Titulo>

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {leituras.map(([prov, l]) => (
          <a key={prov} href={`#${prov}`} className="pn-cartao flex items-center gap-3 rounded-2xl border border-borda bg-superficie/80 p-3 hover:border-white/15">
            <LogoServico provedor={prov} tamanho={34} />
            <span>
              <span className="block text-sm font-medium">{nomeDoServico[prov]}</span>
              <span className="block text-xs text-suave">{!l.configurado ? "sem chave" : l.erro ? "erro" : `${l.itens.length} itens`}</span>
            </span>
          </a>
        ))}
      </div>

      <section id="sites" className="mb-8 scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="grid size-[30px] place-items-center rounded-lg bg-white/[0.06]">
            <Globe className="size-4 text-suave" aria-hidden />
          </span>
          <h2 className="font-display text-lg font-semibold">Sites dos projetos</h2>
          <span className="text-sm text-apagado">se cada site está no ar, conferido pela VPS a cada 5 minutos, e como foram os últimos 30 dias</span>
        </div>
        {!sites.length ? (
          <Vazio>Nenhum projeto com site ainda.</Vazio>
        ) : medidos === undefined || medidos === null ? (
          <Vazio>Aparece quando o medidor da VPS estiver ligado.</Vazio>
        ) : (
          <ListaSites linhas={sites} />
        )}
      </section>

      <div className="space-y-6">
        {leituras.map(([prov, l]) => (
          <section key={prov} id={prov} className="scroll-mt-20">
            <div className="mb-3 flex items-center gap-3">
              <LogoServico provedor={prov} tamanho={30} />
              <h2 className="font-display text-lg font-semibold">{nomeDoServico[prov]}</h2>
              <span className="text-sm text-apagado">{descricao[prov]}</span>
            </div>
            {!l.configurado || l.erro ? (
              <AvisoChave provedor={prov} erro={l.erro} />
            ) : l.itens.length === 0 ? (
              <Vazio>Nada por aqui.</Vazio>
            ) : (
              <Cartao className="p-0!">
                <ul className="divide-y divide-borda">
                  {l.itens.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
                      <div className="min-w-0 flex-1 basis-60">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-texto">{r.nome}</span>
                          {r.tipo && <span className="text-xs text-apagado">{r.tipo}</span>}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-suave">
                          {r.url && (
                            <a href={r.url} target="_blank" rel="noopener noreferrer" className="truncate hover:text-texto">
                              {r.url.replace(/^https?:\/\//, "")}
                            </a>
                          )}
                          {r.repo && <span className="font-mono text-[11px] text-apagado">{r.repo}</span>}
                          {r.atualizadoEm && <span className="text-apagado">{quando(r.atualizadoEm)}</span>}
                        </p>
                      </div>
                      {r.estado && <Estado tom={r.tom}>{r.estado}</Estado>}
                      <ProjetoDoRecurso ligacao={ligacao(r)} provedor={prov} recurso={r.id} nome={r.nome} projetos={lista} />
                      {r.painelUrl && (
                        <a href={r.painelUrl} target="_blank" rel="noopener noreferrer" className="text-apagado hover:text-texto" title={`Abrir no ${nomeDoServico[prov]}`}>
                          <ExternalLink className="size-4" />
                          <span className="sr-only">Abrir no {nomeDoServico[prov]}</span>
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </Cartao>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
