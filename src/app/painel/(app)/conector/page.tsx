import { desconectar } from "@/app/painel/acoes";
import { Confirmar } from "@/components/painel/cliente";
import { LogoProjeto } from "@/components/painel/logo";
import { botaoPequeno, Cartao, quando, Subtitulo, Titulo, Vazio } from "@/components/painel/ui";
import { config } from "@/painel/config";
import { FERRAMENTAS, INSTRUCOES } from "@/painel/mcp";
import { listarConexoes } from "@/painel/oauth";
import { chaveContador, ultimaBatida } from "@/painel/tempo";

export const dynamic = "force-dynamic";

export default async function Conector() {
  const [conexoes, batida] = await Promise.all([listarConexoes(), ultimaBatida()]);
  const url = `${config.url}/api/mcp`;
  return (
    <>
      <Titulo sub="Ligado ao painel, qualquer conversa sua com o Claude lê e atualiza tudo aqui.">
        <span className="flex items-center gap-3">
          <LogoProjeto logo="si:claude" nome="Claude" tamanho={36} /> Claude
        </span>
      </Titulo>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Cartao>
            <Subtitulo>Como ligar (uma vez só)</Subtitulo>
            <ol className="list-decimal space-y-2 pl-5 text-sm text-suave">
              <li>
                No Claude (site ou app), abra <span className="text-texto">Configurações → Conectores</span> e clique em{" "}
                <span className="text-texto">Adicionar conector personalizado</span>.
              </li>
              <li>
                Nome: <span className="text-texto">Painel do Zion</span>. URL:
                <code className="mt-1 block select-all break-all rounded-lg bg-white/[0.05] px-3 py-2 font-mono text-xs text-texto">{url}</code>
              </li>
              <li>
                Clique em <span className="text-texto">Conectar</span>. Abre esta página pedindo permissão: confira que é o Claude e aceite.
              </li>
              <li>Pronto: o conector fica na sua conta e vale para todas as conversas, no site, no app do celular, no computador e no Claude Code.</li>
            </ol>
            <p className="mt-4 text-xs text-apagado">
              No Claude Code pelo terminal: <code className="font-mono">claude mcp add --transport http painel-zion {url}</code>
            </p>
          </Cartao>

          <Cartao id="contador">
            <Subtitulo
              acao={
                batida ? (
                  <span className="text-xs text-emerald-300">ligado · última mensagem {quando(batida)}</span>
                ) : (
                  <span className="text-xs text-apagado">ainda não ligado</span>
                )
              }
            >
              Contador de mensagens
            </Subtitulo>
            <p className="text-sm text-suave">
              Conta quantas mensagens você manda para o Claude e quanto tempo ele trabalha em cada projeto. Vai só a contagem e os repositórios abertos na
              conversa, nunca o texto.{" "}
              <a href="/claude/contador.py" target="_blank" className="text-violet-300 underline-offset-4 hover:underline">
                Ver o código
              </a>
              . Os números aparecem em <a href="/painel/tempo" className="text-texto underline-offset-4 hover:underline">Tempo</a>.
            </p>
            <details className="pn-sanfona mt-3 text-sm">
              <summary className="cursor-pointer text-suave hover:text-texto">Chave do contador (não mande para ninguém)</summary>
              <p className="mt-2 text-suave">
                Quando o Claude abrir a janela segura pedindo a chave de <span className="text-texto">zionbernardo.tech</span>, cole esta:
              </p>
              <code className="mt-1 block select-all break-all rounded-lg bg-white/[0.05] px-3 py-2 font-mono text-xs text-texto">{chaveContador()}</code>
            </details>
          </Cartao>

          <Cartao>
            <Subtitulo>O que o Claude recebe em toda conversa</Subtitulo>
            <p className="mb-3 text-xs text-suave">É o texto fixo do conector: explica o painel e as regras. Ele chega sozinho, sem você precisar repetir.</p>
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-white/[0.03] p-4 font-sans text-xs leading-relaxed text-suave">{INSTRUCOES}</pre>
          </Cartao>

          <Cartao>
            <Subtitulo>O que ele consegue fazer ({FERRAMENTAS.length})</Subtitulo>
            <ul className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
              {FERRAMENTAS.map((f) => (
                <li key={f.nome} className="text-sm">
                  <span className="text-texto">{f.titulo}</span>
                  {f.destrutiva && <span className="ml-1.5 text-[11px] text-rose-300">apaga</span>}
                  {f.leitura && <span className="ml-1.5 text-[11px] text-apagado">só lê</span>}
                  <span className="block text-xs text-suave">{f.descricao}</span>
                </li>
              ))}
            </ul>
          </Cartao>
        </div>

        <div className="space-y-6">
          <Cartao>
            <Subtitulo>Conexões ativas</Subtitulo>
            {conexoes.length ? (
              <ul className="space-y-3">
                {conexoes.map((c) => (
                  <li key={c.id} className="flex items-center gap-3">
                    {/claude/i.test(c.nome) ? (
                      <LogoProjeto logo="si:claude" nome="Claude" tamanho={34} />
                    ) : (
                      <LogoProjeto nome={c.nome || "MCP"} tamanho={34} />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-texto">{c.nome || "Cliente MCP"}</span>
                      <span className="block text-xs text-apagado">
                        desde {quando(c.criado_em)}
                        {c.ultimo_uso && ` · usado ${quando(c.ultimo_uso)}`}
                      </span>
                    </span>
                    <form action={desconectar}>
                      <input type="hidden" name="_token" value={c.id} />
                      <Confirmar pergunta="Desconectar? O Claude vai pedir permissão de novo na próxima vez." className={botaoPequeno}>
                        Desconectar
                      </Confirmar>
                    </form>
                  </li>
                ))}
              </ul>
            ) : (
              <Vazio>Nenhuma conexão ainda.</Vazio>
            )}
          </Cartao>
          <Cartao>
            <Subtitulo>Segurança</Subtitulo>
            <ul className="list-disc space-y-1.5 pl-5 text-xs text-suave">
              <li>Para conectar, é preciso entrar com a sua conta do GitHub e aceitar nesta página.</li>
              <li>O acesso vale 8 horas e se renova sozinho por até 90 dias sem uso. Só o resumo criptográfico dos tokens fica guardado.</li>
              <li>O conector só mexe no painel: não tem acesso a senhas, chaves dos serviços nem aos sites dos clientes.</li>
            </ul>
          </Cartao>
        </div>
      </div>
    </>
  );
}
