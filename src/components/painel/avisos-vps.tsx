import { ExternalLink } from "lucide-react";
import { verAvisos } from "@/app/painel/acoes";
import { Enviar } from "@/components/painel/cliente";
import { LogoProjeto } from "@/components/painel/logo";
import { botaoPequeno, Cartao, Estado, quando } from "@/components/painel/ui";
import { comoMostrar, listarAvisos, type Aviso } from "@/painel/avisos";

const COOLIFY = "https://coolify.zionbernardo.tech";

/** Os avisos mais recentes da VPS (Coolify). O endereço do webhook fica em Instalação. */
export async function AvisosVps() {
  let avisos: Aviso[] = [];
  let erro = false;
  try {
    avisos = await listarAvisos(15);
  } catch {
    erro = true;
  }
  const novos = avisos.filter((a) => !a.visto_em).length;

  return (
    <section id="vps" className="mb-8 scroll-mt-20">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <LogoProjeto logo="si:coolify" nome="Coolify" tamanho={30} />
        <h2 className="font-display text-lg font-semibold">Avisos da VPS</h2>
        <a href={COOLIFY} target="_blank" rel="noopener noreferrer" className="text-sm text-apagado hover:text-texto">
          Coolify
        </a>
        {novos > 0 && <Estado tom="alerta">{novos === 1 ? "1 novo" : `${novos} novos`}</Estado>}
        {novos > 0 && (
          <form action={verAvisos} className="ml-auto">
            <Enviar className={botaoPequeno} pendente="Marcando…">
              Marcar como visto
            </Enviar>
          </form>
        )}
      </div>

      <Cartao className="p-0!">
        {erro ? (
          <p className="px-5 py-4 text-sm text-suave">Não deu para ler os avisos agora.</p>
        ) : avisos.length === 0 ? (
          <p className="px-5 py-4 text-sm text-suave">
            Nenhum aviso ainda. Quando o Coolify avisar de um deploy, um app parado ou o disco cheio, aparece aqui. Para ligar, veja Instalação.
          </p>
        ) : (
          <ul className="divide-y divide-borda">
            {avisos.map((a) => {
              const { titulo, tom } = comoMostrar(a);
              return (
                <li key={a.numero} className={`flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 ${a.visto_em ? "opacity-60" : ""}`}>
                  <span className="min-w-0 flex-1 basis-56">
                    <span className="flex flex-wrap items-center gap-2">
                      <Estado tom={tom}>{titulo}</Estado>
                      {a.alvo && <span className="truncate text-sm text-texto">{a.alvo}</span>}
                      {!a.visto_em && <span className="sr-only">(novo)</span>}
                    </span>
                  </span>
                  <span className="text-xs text-apagado">{quando(a.recebido_em)}</span>
                  {a.link && (
                    <a href={a.link} target="_blank" rel="noopener noreferrer" className="text-apagado hover:text-texto" title="Abrir no Coolify">
                      <ExternalLink className="size-4" />
                      <span className="sr-only">Abrir no Coolify</span>
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}

      </Cartao>
    </section>
  );
}
