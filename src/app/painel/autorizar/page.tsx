import { ShieldCheck } from "lucide-react";
import { botao, botaoSecundario } from "@/components/painel/ui";
import { acharCliente, redirectValido } from "@/painel/oauth";
import { exigirDono } from "@/painel/sessao";
import { responder } from "./acoes";

export const dynamic = "force-dynamic";

type P = Record<string, string | undefined>;

function Erro({ texto }: { texto: string }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="max-w-sm rounded-3xl border border-borda bg-superficie/80 p-8 text-center">
        <h1 className="font-display text-xl font-semibold">Não deu para conectar</h1>
        <p className="mt-2 text-sm text-suave">{texto}</p>
      </div>
    </main>
  );
}

export default async function Autorizar({ searchParams }: { searchParams: Promise<P> }) {
  const p = await searchParams;
  const volta = `/painel/autorizar?${new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => typeof e[1] === "string")).toString()}`;
  await exigirDono(volta);

  if (p.response_type !== "code") return <Erro texto="Pedido sem response_type=code." />;
  if (!p.client_id || !p.redirect_uri) return <Erro texto="Faltam client_id ou redirect_uri." />;
  const cliente = await acharCliente(p.client_id);
  if (!cliente) return <Erro texto="Este cliente não está registrado. Tente adicionar o conector de novo." />;
  if (!cliente.redirect_uris.includes(p.redirect_uri) || !redirectValido(p.redirect_uri))
    return <Erro texto="O endereço de retorno não confere com o registrado." />;
  if (p.code_challenge_method !== "S256" || !p.code_challenge || !/^[A-Za-z0-9_-]{43}$/.test(p.code_challenge))
    return <Erro texto="O pedido precisa de PKCE (S256)." />;

  const destino = new URL(p.redirect_uri);
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <form action={responder} className="w-full max-w-md rounded-3xl border border-borda bg-superficie/80 p-8">
        <ShieldCheck className="size-10 text-violet-300" />
        <h1 className="mt-4 font-display text-xl font-semibold">Conectar ao Painel do Zion?</h1>
        <p className="mt-2 text-sm text-suave">
          <span className="text-texto">{cliente.nome || "Um cliente MCP"}</span> quer ler e atualizar seus projetos, tarefas, ideias e
          resumos, e ver os repositórios e hospedagens.
        </p>
        <p className="mt-3 rounded-xl bg-white/[0.04] px-3 py-2 text-xs text-suave">
          Depois de aceitar, volta para <span className="font-mono text-texto">{destino.host}</span>. Se você não começou isso agora, recuse.
        </p>
        <input type="hidden" name="client_id" value={p.client_id} />
        <input type="hidden" name="redirect_uri" value={p.redirect_uri} />
        <input type="hidden" name="code_challenge" value={p.code_challenge} />
        <input type="hidden" name="state" value={p.state ?? ""} />
        <div className="mt-6 flex gap-3">
          <button type="submit" name="decisao" value="recusar" className={`${botaoSecundario} flex-1`}>
            Recusar
          </button>
          <button type="submit" name="decisao" value="permitir" className={`${botao} flex-1`}>
            Permitir
          </button>
        </div>
      </form>
    </main>
  );
}
