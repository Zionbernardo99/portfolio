"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import * as dados from "@/painel/dados";
import { exigirDono } from "@/painel/sessao";
import { revogarToken } from "@/painel/oauth";
import * as dinheiro from "@/painel/dinheiro";
import * as avisos from "@/painel/avisos";
import * as vps from "@/painel/vps";
import { controlarRecurso, type AcaoApp } from "@/painel/coolify";
import * as tempo from "@/painel/tempo";

export type Estado = { erro?: string; ok?: string } | null;

const txt = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : undefined;
};
const linhas = (f: FormData, k: string) =>
  (txt(f, k) ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
const virgulas = (f: FormData, k: string) =>
  (txt(f, k) ?? "")
    .split(",")
    .map((l) => l.trim())
    .filter(Boolean);

function mensagem(e: unknown) {
  if (e instanceof ZodError) return e.issues.map((i) => i.message).join(". ");
  if (e instanceof Error) return e.message;
  return "Não deu certo. Tente de novo.";
}

function atualizarTelas(portfolio = false) {
  revalidatePath("/painel", "layout");
  if (portfolio) {
    revalidateTag("portfolio", { expire: 0 });
    revalidatePath("/");
    revalidatePath("/curriculo");
  }
}

// ─── Projetos ──────────────────────────────────────────────────────────────

function lerProjeto(f: FormData): dados.EntradaProjeto {
  const links = linhas(f, "links").map((l) => {
    const [rotulo, ...resto] = l.split("|");
    const url = resto.join("|").trim();
    return url ? { rotulo: rotulo.trim(), url } : { rotulo: "Link", url: rotulo.trim() };
  });
  return {
    nome: txt(f, "nome") ?? "",
    slug: txt(f, "slug") || undefined,
    resumo: txt(f, "resumo"),
    descricao: txt(f, "descricao"),
    funcionalidades: f.has("funcionalidades") ? linhas(f, "funcionalidades") : undefined,
    situacao: txt(f, "situacao") as dados.EntradaProjeto["situacao"],
    progresso: txt(f, "progresso") ? Number(txt(f, "progresso")) : undefined,
    proximo_passo: txt(f, "proximo_passo"),
    tipo: txt(f, "tipo") as dados.EntradaProjeto["tipo"],
    cliente: txt(f, "cliente"),
    logo: txt(f, "logo"),
    cores: f.has("cores") ? virgulas(f, "cores") : undefined,
    site_url: txt(f, "site_url"),
    links: f.has("links") ? links : undefined,
    tecnologias: f.has("tecnologias") ? virgulas(f, "tecnologias") : undefined,
    categoria: txt(f, "categoria"),
    ano: txt(f, "ano"),
  };
}

export async function criarProjeto(_: Estado, f: FormData): Promise<Estado> {
  await exigirDono();
  let slug: string;
  try {
    const p = await dados.criarProjeto(lerProjeto(f), "zion");
    const repo = txt(f, "repo");
    if (repo) await dados.vincular(p.slug, "github", repo, repo.split("/")[1] ?? repo);
    slug = p.slug;
  } catch (e) {
    return { erro: mensagem(e) };
  }
  atualizarTelas();
  redirect(`/painel/projetos/${slug}`);
}

export async function salvarProjeto(_: Estado, f: FormData): Promise<Estado> {
  await exigirDono();
  const slug = txt(f, "_projeto") ?? "";
  let novo: string;
  try {
    const entrada = lerProjeto(f);
    const p = await dados.atualizarProjeto(slug, entrada);
    novo = p.slug;
    atualizarTelas(p.portfolio);
  } catch (e) {
    return { erro: mensagem(e) };
  }
  if (novo !== slug) redirect(`/painel/projetos/${novo}`);
  return { ok: "Salvo." };
}

/** Muda só a situação do projeto (menu do botão direito no cartão). */
export async function mudarSituacaoProjeto(slug: string, situacao: string): Promise<Estado> {
  await exigirDono();
  try {
    const p = await dados.atualizarProjeto(slug, { situacao: situacao as dados.Projeto["situacao"] });
    atualizarTelas(p.portfolio);
  } catch (e) {
    return { erro: mensagem(e) };
  }
  return { ok: "Situação mudada." };
}

export async function salvarPortfolio(_: Estado, f: FormData): Promise<Estado> {
  await exigirDono();
  const slug = txt(f, "_projeto") ?? "";
  try {
    await dados.atualizarProjeto(slug, {
      portfolio: f.get("portfolio") === "on",
      destaque: f.get("destaque") === "on",
      portfolio_ordem: Number(txt(f, "portfolio_ordem") || 100),
      capa: txt(f, "capa") ?? "",
      imagens: linhas(f, "imagens"),
    });
  } catch (e) {
    return { erro: mensagem(e) };
  }
  atualizarTelas(true);
  return { ok: "Portfólio atualizado." };
}

export async function excluirProjeto(f: FormData) {
  await exigirDono();
  const p = await dados.excluirProjeto(txt(f, "_projeto") ?? "");
  atualizarTelas(p.portfolio);
  redirect("/painel/projetos");
}

// ─── Tarefas ───────────────────────────────────────────────────────────────

export async function criarTarefa(_: Estado, f: FormData): Promise<Estado> {
  await exigirDono();
  try {
    await dados.criarTarefa(
      txt(f, "_projeto") || txt(f, "projeto") || null,
      { titulo: txt(f, "titulo") ?? "", detalhe: txt(f, "detalhe"), prioridade: txt(f, "prioridade") as "normal", prazo: txt(f, "prazo") || null },
      "zion",
    );
  } catch (e) {
    return { erro: mensagem(e) };
  }
  atualizarTelas();
  return { ok: "Tarefa criada." };
}

export async function mudarTarefa(f: FormData) {
  await exigirDono();
  const situacao = txt(f, "situacao") as dados.Tarefa["situacao"];
  await dados.atualizarTarefa(txt(f, "_tarefa") ?? "", { situacao }, "zion");
  atualizarTelas();
}

export async function editarTarefa(_: Estado, f: FormData): Promise<Estado> {
  await exigirDono();
  try {
    await dados.atualizarTarefa(
      txt(f, "_tarefa") ?? "",
      {
        titulo: txt(f, "titulo"),
        detalhe: txt(f, "detalhe"),
        prioridade: txt(f, "prioridade") as "normal",
        prazo: txt(f, "prazo") || null,
        situacao: txt(f, "situacao") as "a_fazer",
      },
      "zion",
    );
  } catch (e) {
    return { erro: mensagem(e) };
  }
  atualizarTelas();
  return { ok: "Salvo." };
}

export async function excluirTarefa(f: FormData) {
  await exigirDono();
  await dados.excluirTarefa(txt(f, "_tarefa") ?? "");
  atualizarTelas();
}

// ─── Ideias ────────────────────────────────────────────────────────────────

export async function criarIdeia(_: Estado, f: FormData): Promise<Estado> {
  await exigirDono();
  try {
    await dados.criarIdeia({ titulo: txt(f, "titulo") ?? "", detalhe: txt(f, "detalhe") }, "zion");
  } catch (e) {
    return { erro: mensagem(e) };
  }
  atualizarTelas();
  return { ok: "Ideia anotada." };
}

export async function mudarIdeia(f: FormData) {
  await exigirDono();
  await dados.atualizarIdeia(txt(f, "_ideia") ?? "", { situacao: txt(f, "situacao") as "nova" });
  atualizarTelas();
}

export async function ideiaParaProjeto(f: FormData) {
  await exigirDono();
  const p = await dados.ideiaParaProjeto(txt(f, "_ideia") ?? "", "zion");
  atualizarTelas();
  redirect(`/painel/projetos/${p.slug}`);
}

export async function excluirIdeia(f: FormData) {
  await exigirDono();
  await dados.excluirIdeia(txt(f, "_ideia") ?? "");
  atualizarTelas();
}

// ─── Vínculos ──────────────────────────────────────────────────────────────

export async function vincular(f: FormData) {
  await exigirDono();
  const projeto = txt(f, "projeto");
  if (!projeto) return;
  await dados.vincular(projeto, txt(f, "provedor") as dados.Provedor, txt(f, "recurso") ?? "", txt(f, "nome") ?? "");
  atualizarTelas();
}

export async function desvincular(f: FormData) {
  await exigirDono();
  await dados.desvincular(txt(f, "provedor") as dados.Provedor, txt(f, "recurso") ?? "");
  atualizarTelas();
}

/** Cria o projeto a partir de um repositório do GitHub e já deixa ligado. */
export async function projetoDoRepo(f: FormData) {
  await exigirDono();
  const repo = txt(f, "repo") ?? "";
  const nome = txt(f, "nome") || repo.split("/")[1] || repo;
  const p = await dados.criarProjeto(
    { nome: nome.slice(0, 80), resumo: (txt(f, "descricao") ?? "").slice(0, 300), site_url: txt(f, "site") ?? "" },
    "zion",
  );
  await dados.vincular(p.slug, "github", repo, repo.split("/")[1] ?? repo);
  atualizarTelas();
  redirect(`/painel/projetos/${p.slug}`);
}

export async function atualizarServicos() {
  await exigirDono();
  revalidateTag("infra", { expire: 0 });
  revalidatePath("/painel", "layout");
}

// ─── Resumos ───────────────────────────────────────────────────────────────

export async function salvarResumo(_: Estado, f: FormData): Promise<Estado> {
  await exigirDono();
  try {
    await dados.salvarResumo(txt(f, "texto") ?? "", txt(f, "semana") || null, "zion");
  } catch (e) {
    return { erro: mensagem(e) };
  }
  atualizarTelas();
  return { ok: "Resumo salvo." };
}

// ─── Faturamento ───────────────────────────────────────────────────────────

const lerGasto = (f: FormData) => ({
  descricao: txt(f, "descricao") ?? "",
  valor: txt(f, "valor") ?? "",
  frequencia: (txt(f, "frequencia") ?? "mensal") as dinheiro.Frequencia,
  inicio: txt(f, "inicio") ?? "",
  fim: txt(f, "fim") || null,
});

const lerRecebimento = (f: FormData) => ({
  descricao: txt(f, "descricao") ?? "",
  pagador: txt(f, "pagador"),
  valor: txt(f, "valor") ?? "",
  taxa: txt(f, "taxa") ?? "",
  vencimento: txt(f, "vencimento") || null,
  pago_em: txt(f, "pago_em") || null,
});

export async function criarGasto(_: Estado, f: FormData): Promise<Estado> {
  await exigirDono();
  try {
    await dinheiro.criarGasto(txt(f, "projeto") || null, lerGasto(f), "zion");
  } catch (e) {
    return { erro: mensagem(e) };
  }
  atualizarTelas();
  return { ok: "Gasto anotado." };
}

export async function editarGasto(_: Estado, f: FormData): Promise<Estado> {
  await exigirDono();
  try {
    await dinheiro.atualizarGasto(txt(f, "_gasto") ?? "", { ...lerGasto(f), projeto: txt(f, "projeto") || null });
  } catch (e) {
    return { erro: mensagem(e) };
  }
  atualizarTelas();
  return { ok: "Salvo." };
}

/** Parou de pagar: o gasto fica no histórico, mas sai da conta do mês. */
export async function encerrarGasto(f: FormData) {
  await exigirDono();
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const fim = txt(f, "reabrir") ? null : hoje;
  await dinheiro.atualizarGasto(txt(f, "_gasto") ?? "", { fim });
  atualizarTelas();
}

export async function excluirGasto(f: FormData) {
  await exigirDono();
  await dinheiro.excluirGasto(txt(f, "_gasto") ?? "");
  atualizarTelas();
}

export async function criarRecebimento(_: Estado, f: FormData): Promise<Estado> {
  await exigirDono();
  try {
    await dinheiro.criarRecebimento(txt(f, "projeto") || null, lerRecebimento(f), "zion");
  } catch (e) {
    return { erro: mensagem(e) };
  }
  atualizarTelas();
  return { ok: "Recebimento anotado." };
}

export async function editarRecebimento(_: Estado, f: FormData): Promise<Estado> {
  await exigirDono();
  try {
    await dinheiro.atualizarRecebimento(txt(f, "_recebimento") ?? "", { ...lerRecebimento(f), projeto: txt(f, "projeto") || null });
  } catch (e) {
    return { erro: mensagem(e) };
  }
  atualizarTelas();
  return { ok: "Salvo." };
}

export async function marcarRecebido(f: FormData) {
  await exigirDono();
  await dinheiro.marcarRecebido(txt(f, "_recebimento") ?? "", txt(f, "recebido") === "sim");
  atualizarTelas();
}

/** Parcela pela tela: data de hoje ou antes já entrou; data futura vai entrar. */
export async function adicionarParte(_: Estado, f: FormData): Promise<Estado> {
  await exigirDono();
  const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const dia = txt(f, "data") || hoje;
  const vezes = Number(txt(f, "vezes") || 1);
  try {
    if (dia <= hoje && vezes > 1) throw new Error("Para repetir todo mês, escolha a data da primeira parcela que ainda vai entrar.");
    await dinheiro.registrarParte(
      txt(f, "_recebimento") ?? "",
      { valor: txt(f, "valor") ?? "", ...(dia <= hoje ? { pago_em: dia } : { vencimento: dia, vezes }) },
      "zion",
    );
  } catch (e) {
    return { erro: mensagem(e) };
  }
  atualizarTelas();
  return { ok: dia <= hoje ? "Parcela anotada como recebida." : vezes > 1 ? `${vezes} parcelas marcadas.` : "Parcela marcada." };
}

export async function marcarParte(f: FormData) {
  await exigirDono();
  await dinheiro.marcarParte(txt(f, "_parte") ?? "", txt(f, "recebida") === "sim");
  atualizarTelas();
}

export async function excluirParte(f: FormData) {
  await exigirDono();
  await dinheiro.excluirParte(txt(f, "_parte") ?? "");
  atualizarTelas();
}

export async function excluirRecebimento(f: FormData) {
  await exigirDono();
  await dinheiro.excluirRecebimento(txt(f, "_recebimento") ?? "");
  atualizarTelas();
}

// ─── Conector ──────────────────────────────────────────────────────────────

export async function desconectar(f: FormData) {
  await exigirDono();
  await revogarToken(txt(f, "_token") ?? "");
  revalidatePath("/painel/conector");
}

// ─── Avisos da VPS ─────────────────────────────────────────────────────────

export async function verAvisos() {
  await exigirDono();
  await avisos.marcarAvisosVistos();
  revalidatePath("/painel", "layout");
}

// ─── Tempo ─────────────────────────────────────────────────────────────────

export async function iniciarCronometro(f: FormData) {
  await exigirDono();
  const projeto = txt(f, "projeto");
  if (!projeto) return;
  await tempo.iniciarCronometro(projeto);
  revalidatePath("/painel", "layout");
}

export async function pararCronometro() {
  await exigirDono();
  await tempo.pararCronometro();
  revalidatePath("/painel", "layout");
}

export async function anotarHoras(_: Estado, f: FormData): Promise<Estado> {
  await exigirDono();
  try {
    const projeto = txt(f, "projeto");
    if (!projeto) return { erro: "Escolha o projeto." };
    await tempo.anotarHoras(projeto, { dia: txt(f, "dia") ?? "", duracao: txt(f, "duracao") ?? "", nota: txt(f, "nota") });
    revalidatePath("/painel", "layout");
    return { ok: "Horas anotadas." };
  } catch (e) {
    return { erro: mensagem(e) };
  }
}

export async function excluirHora(f: FormData) {
  await exigirDono();
  await tempo.excluirHora(txt(f, "_hora") ?? "");
  revalidatePath("/painel", "layout");
}

export async function ligarConversa(f: FormData) {
  await exigirDono();
  await tempo.ligarConversa(txt(f, "_sessao") ?? "", txt(f, "projeto") || null);
  revalidatePath("/painel", "layout");
}

// ─── Busca rápida ──────────────────────────────────────────────────────────

export async function indiceBusca() {
  await exigirDono();
  return dados.indiceBusca();
}

// ─── VPS ───────────────────────────────────────────────────────────────────

export async function salvarVps(_: Estado, f: FormData): Promise<Estado> {
  await exigirDono();
  try {
    await vps.salvarVps({
      nome: txt(f, "nome") ?? "",
      provedor: txt(f, "provedor") ?? "",
      plano: txt(f, "plano") ?? "",
      regiao: txt(f, "regiao") ?? "",
      contratado_em: txt(f, "contratado_em") || null,
      vence_em: txt(f, "vence_em") || null,
      valor: txt(f, "valor") || null,
      renovacao: txt(f, "renovacao") || null,
      frequencia: (txt(f, "frequencia") as "mensal" | "anual") || "mensal",
      reembolso_ate: txt(f, "reembolso_ate") || null,
      notas: txt(f, "notas") ?? "",
    });
  } catch (e) {
    return { erro: mensagem(e) };
  }
  revalidatePath("/painel", "layout");
  return { ok: "Salvo." };
}

export async function pagueiVps() {
  await exigirDono();
  await vps.marcarPago();
  revalidatePath("/painel", "layout");
}

/** Liga, desliga, reinicia ou apaga um app da VPS pelo Coolify. */
export async function controlarApp(uuid: string, acao: AcaoApp, confirmacao = ""): Promise<Estado> {
  await exigirDono();
  try {
    const r = await controlarRecurso(String(uuid), acao, String(confirmacao ?? ""));
    // Desligado de propósito não vira aviso de "está parado".
    await vps.marcarDesligado(String(uuid), acao === "desligar");
    revalidatePath("/painel/vps");
    return { ok: r.texto };
  } catch (e) {
    return { erro: mensagem(e) };
  }
}
