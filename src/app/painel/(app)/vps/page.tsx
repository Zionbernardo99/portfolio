import Link from "next/link";
import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, CircleHelp } from "lucide-react";
import { pagueiVps } from "@/app/painel/acoes";
import { AvisosVps } from "@/components/painel/avisos-vps";
import { Confirmar } from "@/components/painel/cliente";
import { reais } from "@/components/painel/dinheiro";
import { LogoProjeto } from "@/components/painel/logo";
import { Markdown } from "@/components/painel/markdown";
import { EditarVps } from "@/components/painel/vps";
import { GraficoVps } from "@/components/painel/vps-grafico";
import { botaoPequeno, botaoSecundario, Cartao, dataCurta, Estado, quando, Subtitulo, Titulo, Vazio } from "@/components/painel/ui";
import { config } from "@/painel/config";
import { listarProjetos } from "@/painel/dados";
import type { Tom } from "@/painel/servicos";
import { chaveMedidor, diasAte, historico, lerVps, semNoticia, ultimaLeitura, type App, type Leitura } from "@/painel/vps";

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

const faixa = (v: number) =>
  v >= 90
    ? { tom: "erro" as Tom, texto: "No limite", cor: "#dc3c3d" }
    : v >= 75
      ? { tom: "alerta" as Tom, texto: "Apertado", cor: "#fbb315" }
      : { tom: "ok" as Tom, texto: "Folgado", cor: "#338ced" };

function Medidor({ titulo, valor, detalhe }: { titulo: string; valor: number | null; detalhe: string }) {
  const f = valor === null ? null : faixa(valor);
  return (
    <Cartao>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-suave">{titulo}</p>
        {f && <Estado tom={f.tom}>{f.texto}</Estado>}
      </div>
      <p className="mt-2 font-display text-3xl font-semibold tabular-nums tracking-tight text-texto">{valor === null ? "Sem leitura" : pct(valor)}</p>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-[#338ced]/15"
        role="meter"
        aria-label={titulo}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={valor ?? undefined}
      >
        {f && valor !== null && valor > 0 && (
          <div className="pn-barra h-full w-full rounded-full" style={{ background: f.cor, scale: `${Math.max(valor, 1.5) / 100} 1` }} />
        )}
      </div>
      <p className="mt-2 text-xs text-apagado">{detalhe}</p>
    </Cartao>
  );
}

// ─── O que roda na VPS ─────────────────────────────────────────────────────

type ProjetoCurto = { slug: string; nome: string; logo: string };

function estadoApp(a: App): { tom: Tom; texto: string } {
  if (a.estado !== "running") return { tom: a.estado === "exited" ? "erro" : "alerta", texto: a.estado === "exited" ? "Parado" : (a.estado ?? "?") };
  if (a.saude === "doente") return { tom: "erro", texto: "Com problema" };
  return { tom: "ok", texto: "Rodando" };
}

function Apps({ apps, ramTotal, projetos }: { apps: App[]; ramTotal: number; projetos: ProjetoCurto[] }) {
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
            <Cartao className="p-0">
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
                  const e = estadoApp(a);
                  const parte = ramTotal > 0 ? a.ram / ramTotal : 0;
                  return (
                    <li key={a.container ?? a.nome} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 px-5 py-2.5 sm:grid-cols-[minmax(0,14rem)_auto_1fr_auto]">
                      <span className="min-w-0 truncate text-sm text-texto" title={a.container ?? undefined}>
                        {a.nome}
                      </span>
                      <Estado tom={e.tom}>{e.texto}</Estado>
                      <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-[#e76624]/15 sm:col-span-1" title={`Memória: ${tamanho(a.ram)}`}>
                        {a.ram > 0 && <div className="pn-barra h-full w-full rounded-full bg-[#e76624]" style={{ scale: `${Math.max(parte, 0.01)} 1` }} />}
                      </div>
                      <span className="col-span-2 text-right font-mono text-xs tabular-nums text-suave sm:col-span-1 sm:w-36">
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
  const b = d.backup;
  const itens: Item[] = [];
  const nao = (titulo: string): Item => ({ tom: "neutro", titulo, detalhe: "Não deu para conferir agora." });

  if (b) {
    const idade = b.ultimo ? d.medido_em - b.ultimo : null;
    itens.push(
      idade === null
        ? { tom: "alerta", titulo: "Nenhum backup do Coolify encontrado" }
        : {
            tom: idade > 26 * 3600 ? "alerta" : "ok",
            titulo: `Último backup do Coolify ${quando(new Date(b.ultimo! * 1000))}`,
            detalhe: `${b.tamanho ? tamanho(b.tamanho) : ""}${b.quantos ? ` · ${b.quantos} ${b.quantos === 1 ? "guardado" : "guardados"} na VPS` : ""}${idade > 26 * 3600 ? " · mais de um dia sem backup" : ""}`,
          },
    );
  }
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

// ─── Página ────────────────────────────────────────────────────────────────

export default async function PaginaVps() {
  const [v, l, pontos, projetos] = await Promise.all([lerVps(), ultimaLeitura(), historico(), listarProjetos({ incluirArquivados: true })]);
  const d = l?.dados;
  const ram = d?.ram;
  const disco = d?.disco;
  const itens = d ? protecoes(d) : [];
  const medidor = `${config.url}/api/painel/vps?chave=${chaveMedidor()}`;
  const comando = [
    `sudo curl -fsSL ${config.url}/vps/medidor.py -o /usr/local/bin/painel-vps && sudo chmod 700 /usr/local/bin/painel-vps`,
    `echo 'PAINEL_VPS_URL=${medidor}' | sudo tee /etc/painel-vps.env > /dev/null && sudo chmod 600 /etc/painel-vps.env`,
    `echo '*/5 * * * * root /usr/bin/python3 /usr/local/bin/painel-vps > /dev/null 2>&1' | sudo tee /etc/cron.d/painel-vps > /dev/null`,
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
              valor={d.cpu.uso ?? null}
              detalhe={`${d.cpu.nucleos} ${d.cpu.nucleos === 1 ? "núcleo" : "núcleos"}${d.cpu.carga ? ` · carga ${d.cpu.carga.map((c) => c.toLocaleString("pt-BR")).join(" · ")}` : ""}`}
            />
            <Medidor
              titulo="Memória"
              valor={ram && ram.total ? (100 * ram.usada) / ram.total : null}
              detalhe={ram ? `${gb(ram.usada)} de ${gb(ram.total)}` : "Sem leitura"}
            />
            <Medidor
              titulo="Disco"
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

      {d?.apps && (
        <section className="mb-8">
          <Subtitulo>
            O que roda nela <span className="ml-1 text-sm font-normal text-apagado">memória e processador de cada projeto</span>
          </Subtitulo>
          {d.apps.length ? <Apps apps={d.apps} ramTotal={ram?.total ?? 0} projetos={projetos} /> : <Vazio>Nada rodando no Docker.</Vazio>}
        </section>
      )}

      <section className="mb-8 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <Subtitulo>Proteções</Subtitulo>
          {itens.length ? (
            <Cartao className="p-0">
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
    </>
  );
}
