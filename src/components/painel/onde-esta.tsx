import type { ReactNode } from "react";
import { ArrowUpRight, Building2, CodeXml, Database, Globe, Link2, Server, Unlink, type LucideIcon } from "lucide-react";
import { desvincular, vincular } from "@/app/painel/acoes";
import { Confirmar } from "./cliente";
import { Escolha } from "./campos";
import { LogoServico, nomeDoServico } from "./logo";
import { botaoPequeno, botaoSecundario, campo } from "./ui";
import { PROVEDORES, type Provedor, type Vinculo } from "@/painel/dados";
import type { Hospedagem } from "@/painel/hospedagem";

const linkDoPainel: Partial<Record<Provedor, (id: string) => string>> = {
  github: (id) => `https://github.com/${id}`,
  supabase: (id) => `https://supabase.com/dashboard/project/${id}`,
  neon: (id) => `https://console.neon.tech/app/projects/${id}`,
};

function Linha({
  logo,
  nome,
  detalhe,
  href,
  acao,
}: {
  logo: ReactNode;
  nome: string;
  detalhe: ReactNode;
  href?: string;
  acao?: ReactNode;
}) {
  const miolo = (
    <>
      {logo}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 truncate text-sm font-medium text-texto">
          <span className="truncate">{nome}</span>
          {href && <ArrowUpRight aria-hidden className="pn-seta-link size-3.5 shrink-0 text-suave" />}
        </span>
        <span className="block truncate text-xs text-suave">{detalhe}</span>
      </span>
    </>
  );
  return (
    <li className="pn-lugar flex items-center gap-1 rounded-xl border border-borda bg-white/[0.02]">
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2.5 outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60">
          {miolo}
        </a>
      ) : (
        <span className="flex min-w-0 flex-1 items-center gap-3 p-2.5">{miolo}</span>
      )}
      {acao && <span className="pr-2">{acao}</span>}
    </li>
  );
}

function Falta({ icone, children }: { icone: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-dashed border-borda p-2.5 text-xs text-suave">
      <span className="grid size-[30px] shrink-0 place-items-center rounded-[28%] bg-white/[0.03] text-apagado">{icone}</span>
      {children}
    </li>
  );
}

function Desligar({ v }: { v: Vinculo }) {
  return (
    <form action={desvincular}>
      <input type="hidden" name="provedor" value={v.provedor} />
      <input type="hidden" name="recurso" value={v.recurso_id} />
      <Confirmar pergunta={`Desligar ${v.nome || v.recurso_id} deste projeto?`} className={botaoPequeno}>
        <Unlink className="size-3" />
        <span className="sr-only">Desligar</span>
      </Confirmar>
    </form>
  );
}

function Grupo({ titulo, icone: Icone, children }: { titulo: string; icone: LucideIcon; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-suave">
        <Icone aria-hidden className="size-3.5 shrink-0 text-apagado" />
        {titulo}
      </p>
      <ul className="space-y-1.5">{children}</ul>
    </div>
  );
}

/** "Onde está": código, site e hospedagem, banco de dados. */
export function OndeEsta({
  slug,
  tipo,
  siteUrl,
  hospedagem,
  vinculos,
}: {
  slug: string;
  tipo?: string;
  siteUrl: string;
  hospedagem: Hospedagem | null;
  vinculos: Vinculo[];
}) {
  const de = (...p: Provedor[]) => vinculos.filter((v) => p.includes(v.provedor));
  const codigo = de("github");
  const hosp = de("vercel", "netlify", "cloudflare");
  const bancos = de("supabase", "neon");
  const host = siteUrl ? siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "") : "";

  // Projeto do trabalho roda na estrutura da empresa: nada de hospedagem ou banco aqui.
  if (tipo === "trabalho" && !hosp.length && !bancos.length) {
    return (
      <div className="space-y-4">
        {siteUrl && (
          <Grupo titulo="Site" icone={Globe}>
            <Linha
              logo={
                <span className="grid size-[30px] shrink-0 place-items-center rounded-[28%] border border-borda bg-white/[0.04] text-suave">
                  <Globe className="size-4" />
                </span>
              }
              nome={host}
              detalhe="Site no ar"
              href={siteUrl}
            />
          </Grupo>
        )}
        <div className="flex gap-3 rounded-xl border border-borda bg-white/[0.02] p-3">
          <span className="grid size-[30px] shrink-0 place-items-center rounded-[28%] bg-white/[0.04] text-suave">
            <Building2 className="size-4" />
          </span>
          <p className="text-xs leading-relaxed text-suave">
            <span className="block text-sm font-medium text-texto">Projeto do trabalho</span>
            O código, a hospedagem e o banco ficam na estrutura da empresa, por isso não aparecem aqui.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Grupo titulo="Código" icone={CodeXml}>
        {codigo.length ? (
          codigo.map((v) => (
            <Linha
              key={v.id}
              logo={<LogoServico provedor="github" tamanho={30} />}
              nome={v.recurso_id}
              detalhe="Repositório no GitHub"
              href={linkDoPainel.github!(v.recurso_id)}
              acao={<Desligar v={v} />}
            />
          ))
        ) : (
          <Falta icone={<Link2 className="size-4" />}>Nenhum repositório ligado.</Falta>
        )}
      </Grupo>

      <Grupo titulo="Site e hospedagem" icone={Server}>
        {siteUrl ? (
          <Linha
            logo={
              hospedagem?.provedor ? (
                <LogoServico provedor={hospedagem.provedor} tamanho={30} />
              ) : (
                <span className="grid size-[30px] shrink-0 place-items-center rounded-[28%] border border-borda bg-white/[0.04] text-suave">
                  <Globe className="size-4" />
                </span>
              )
            }
            nome={host}
            detalhe={hospedagem ? `No ar na ${hospedagem.servidor}` : "Site no ar"}
            href={siteUrl}
          />
        ) : (
          <Falta icone={<Globe className="size-4" />}>Sem site no ar. Coloque o endereço em Editar projeto.</Falta>
        )}
        {hosp.map((v) => (
          <Linha
            key={v.id}
            logo={<LogoServico provedor={v.provedor} tamanho={30} />}
            nome={v.nome || v.recurso_id}
            detalhe={`Projeto na ${nomeDoServico[v.provedor]}`}
            acao={<Desligar v={v} />}
          />
        ))}
      </Grupo>

      <Grupo titulo="Banco de dados" icone={Database}>
        {bancos.length ? (
          bancos.map((v) => (
            <Linha
              key={v.id}
              logo={<LogoServico provedor={v.provedor} tamanho={30} />}
              nome={v.nome || v.recurso_id}
              detalhe={`Banco no ${nomeDoServico[v.provedor]}`}
              href={linkDoPainel[v.provedor]?.(v.recurso_id)}
              acao={<Desligar v={v} />}
            />
          ))
        ) : (
          <Falta icone={<Database className="size-4" />}>Nenhum banco ligado. Use o &quot;Ligar outro serviço&quot; abaixo.</Falta>
        )}
      </Grupo>

      <details className="pn-sanfona">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-xs text-suave hover:text-texto">
          <Link2 className="size-3.5" /> Ligar outro serviço
        </summary>
        <form action={vincular} className="mt-3 grid gap-2">
          <input type="hidden" name="projeto" value={slug} />
          <Escolha
            name="provedor"
            ariaLabel="Serviço"
            defaultValue="supabase"
            opcoes={PROVEDORES.map((s) => ({ valor: s, rotulo: nomeDoServico[s] }))}
          />
          <input name="recurso" required maxLength={200} placeholder='Id (no GitHub, "dono/repo"; no Supabase, o ref do projeto)' className={campo} aria-label="Id do recurso" />
          <input name="nome" maxLength={200} placeholder="Nome para mostrar" className={campo} aria-label="Nome para mostrar" />
          <button type="submit" className={botaoSecundario}>
            <Link2 className="size-4" /> Ligar
          </button>
        </form>
      </details>
    </div>
  );
}
