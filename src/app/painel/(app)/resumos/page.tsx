import { salvarResumo } from "@/app/painel/acoes";
import { Enviar, FormAcao } from "@/components/painel/cliente";
import { LogoProjeto } from "@/components/painel/logo";
import { Markdown } from "@/components/painel/markdown";
import { LinhaTarefa } from "@/components/painel/tarefa";
import { botao, Cartao, campo, quando, rotulo, Subtitulo, Titulo, Vazio } from "@/components/painel/ui";
import { dadosDaSemana, listarResumos, rotulos } from "@/painel/dados";

export const dynamic = "force-dynamic";

const br = (iso: string) => iso.split("-").reverse().join("/");
const mais = (iso: string, dias: number) => {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
};

export default async function Resumos() {
  const [semana, resumos] = await Promise.all([dadosDaSemana(), listarResumos(12)]);
  const porAutor = { zion: 0, claude: 0 };
  const porProjeto = new Map<string, { nome: string; logo: string | null; n: number }>();
  for (const t of semana.feitas) {
    if (t.feita_por) porAutor[t.feita_por]++;
    const k = t.projeto_slug ?? "geral";
    const g = porProjeto.get(k) ?? { nome: t.projeto_nome ?? "Geral", logo: t.projeto_logo, n: 0 };
    g.n++;
    porProjeto.set(k, g);
  }
  const atual = resumos.find((r) => r.semana === semana.semana);

  return (
    <>
      <Titulo sub={`Semana de ${br(semana.semana)} a ${br(mais(semana.semana, 6))}`}>Resumo semanal</Titulo>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Cartao>
            <Subtitulo>Esta semana até agora</Subtitulo>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                [semana.feitas.length, "tarefas feitas"],
                [semana.criadas.length, "tarefas novas"],
                [semana.atrasadas.length, "atrasadas"],
                [semana.ideias.length, "ideias novas"],
              ].map(([v, t]) => (
                <div key={t} className="rounded-xl bg-white/[0.03] p-3">
                  <p className="font-display text-2xl font-semibold">{v}</p>
                  <p className="text-xs text-suave">{t}</p>
                </div>
              ))}
            </div>
            {semana.feitas.length > 0 && (
              <>
                <p className="mt-4 text-sm text-suave">
                  Feitas por <span className="text-violet-300">{rotulos.autor.zion}</span>: {porAutor.zion} · por{" "}
                  <span className="text-orange-300">{rotulos.autor.claude}</span>: {porAutor.claude}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[...porProjeto.values()].map((g) => (
                    <span key={g.nome} className="flex items-center gap-2 rounded-full border border-borda py-1 pr-3 pl-1 text-xs text-suave">
                      <LogoProjeto logo={g.logo} nome={g.nome} tamanho={20} />
                      {g.nome} <span className="font-mono text-texto">{g.n}</span>
                    </span>
                  ))}
                </div>
                <ul className="-mx-2 mt-4">
                  {semana.feitas.map((t) => (
                    <LinhaTarefa key={t.id} t={t} mostrarProjeto />
                  ))}
                </ul>
              </>
            )}
          </Cartao>

          <Cartao>
            <Subtitulo>Resumos</Subtitulo>
            {resumos.length ? (
              <div className="divide-y divide-borda">
                {resumos.map((r) => (
                  <article key={r.id} className="py-5 first:pt-0 last:pb-0">
                    <p className="mb-2 text-xs text-apagado">
                      Semana de {br(r.semana)} · escrito por {rotulos.autor[r.criado_por]} · {quando(r.atualizado_em)}
                    </p>
                    <div className="text-sm">
                      <Markdown texto={r.texto} />
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <Vazio>Nenhum resumo salvo ainda.</Vazio>
            )}
          </Cartao>
        </div>

        <div className="space-y-6">
          <Cartao>
            <Subtitulo>Pedir ao Claude</Subtitulo>
            <p className="text-sm text-suave">
              Em qualquer conversa com o conector ligado, diga: <span className="text-texto">&ldquo;faz o resumo semanal do painel&rdquo;</span>.
              Ele lê os dados da semana, escreve o que andou, o que travou e o que vem a seguir, e salva aqui.
            </p>
          </Cartao>
          <Cartao>
            <details className="pn-sanfona">
              <summary className="cursor-pointer font-display font-semibold">{atual ? "Editar o resumo desta semana" : "Escrever eu mesmo"}</summary>
              <FormAcao acao={salvarResumo} className="mt-4 grid gap-3">
                <input type="hidden" name="semana" value={semana.semana} />
                <label>
                  <span className={rotulo}>Texto (aceita **negrito**, # título e - listas)</span>
                  <textarea name="texto" defaultValue={atual?.texto ?? ""} rows={10} maxLength={12000} required className={campo} />
                </label>
                <Enviar className={botao}>Salvar resumo</Enviar>
              </FormAcao>
            </details>
          </Cartao>
        </div>
      </div>
    </>
  );
}
