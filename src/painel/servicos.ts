import "server-only";
import { config } from "./config";
import type { Provedor } from "./dados";

/**
 * Leitura (só leitura) do que existe em cada serviço. As respostas ficam em
 * cache por 5 minutos; o botão "Atualizar" da tela limpa a etiqueta "infra".
 */

export type Tom = "ok" | "alerta" | "erro" | "neutro";

export type Recurso = {
  provedor: Provedor;
  /** Identificador estável no serviço (no GitHub, "dono/repo"). */
  id: string;
  nome: string;
  tipo?: string;
  url?: string;
  painelUrl?: string;
  estado?: string;
  tom?: Tom;
  detalhe?: string;
  /** ISO 8601 */
  atualizadoEm?: string;
  /** Repositório do GitHub ligado ao recurso, quando o serviço informa. */
  repo?: string;
  privado?: boolean;
  /** Só no GitHub. */
  linguagem?: string;
  descricao?: string;
};

export type Leitura = { provedor: Provedor; configurado: boolean; erro?: string; itens: Recurso[] };

const CACHE: RequestInit = { next: { revalidate: 300, tags: ["infra"] } };

async function pegar<T>(url: string, headers: Record<string, string>): Promise<T> {
  const r = await fetch(url, { headers: { Accept: "application/json", ...headers }, ...CACHE });
  if (!r.ok) {
    if (r.status === 401 || r.status === 403) throw new Error("a chave foi recusada (confira as permissões)");
    throw new Error(`o serviço respondeu ${r.status}`);
  }
  return (await r.json()) as T;
}

async function ler(provedor: Provedor, chave: string, fn: () => Promise<Recurso[]>): Promise<Leitura> {
  if (!chave) return { provedor, configurado: false, itens: [] };
  try {
    const itens = await fn();
    return { provedor, configurado: true, itens };
  } catch (e) {
    return { provedor, configurado: true, itens: [], erro: e instanceof Error ? e.message : "falha ao ler" };
  }
}

const repoDeUrl = (url?: string | null) => {
  const m = url?.match(/github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/i);
  return m ? `${m[1]}/${m[2]}` : undefined;
};

// ─── GitHub ────────────────────────────────────────────────────────────────

type RepoGithub = {
  full_name: string;
  name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  private: boolean;
  archived: boolean;
  fork: boolean;
  language: string | null;
  pushed_at: string;
};

export async function lerGithub(): Promise<Leitura> {
  const chave = config.chaves.github;
  return ler("github", chave, async () => {
    const todos: RepoGithub[] = [];
    for (let pagina = 1; pagina <= 5; pagina++) {
      const lote = await pegar<RepoGithub[]>(
        `https://api.github.com/user/repos?per_page=100&page=${pagina}&sort=pushed&affiliation=owner,collaborator,organization_member`,
        { Authorization: `Bearer ${chave}`, "X-GitHub-Api-Version": "2022-11-28" },
      );
      todos.push(...lote);
      if (lote.length < 100) break;
    }
    return todos.map((r) => ({
      provedor: "github" as const,
      id: r.full_name,
      nome: r.name,
      tipo: r.fork ? "Fork" : r.private ? "Privado" : "Público",
      url: r.homepage || undefined,
      painelUrl: r.html_url,
      estado: r.archived ? "Arquivado" : undefined,
      tom: r.archived ? ("neutro" as const) : undefined,
      detalhe: [r.language, r.description].filter(Boolean).join(" · ") || undefined,
      atualizadoEm: r.pushed_at,
      repo: r.full_name,
      privado: r.private,
      linguagem: r.language ?? undefined,
      descricao: r.description ?? undefined,
    }));
  });
}

// ─── Vercel ────────────────────────────────────────────────────────────────

type ProjetoVercel = {
  id: string;
  name: string;
  framework?: string | null;
  updatedAt?: number;
  link?: { type?: string; org?: string; repo?: string };
  targets?: { production?: { url?: string; alias?: string[]; readyState?: string; createdAt?: number } };
  latestDeployments?: { url?: string; readyState?: string; createdAt?: number }[];
  alias?: { domain: string }[];
};

const tomVercel = (estado?: string): Tom =>
  estado === "READY" ? "ok" : estado === "ERROR" ? "erro" : estado ? "alerta" : "neutro";
const nomeEstadoVercel: Record<string, string> = {
  READY: "No ar",
  ERROR: "Erro no deploy",
  BUILDING: "Publicando",
  QUEUED: "Na fila",
  CANCELED: "Cancelado",
  INITIALIZING: "Começando",
};

export async function lerVercel(): Promise<Leitura> {
  const chave = config.chaves.vercel;
  return ler("vercel", chave, async () => {
    const h = { Authorization: `Bearer ${chave}` };
    // Sem time escolhido, lê a conta pessoal e todos os times que a chave alcança.
    const fixo = config.chaves.vercelTime;
    const times = fixo
      ? [fixo]
      : [
          "",
          ...(
            await pegar<{ teams: { id: string }[] }>("https://api.vercel.com/v2/teams?limit=50", h).catch(() => ({ teams: [] }))
          ).teams.map((t) => t.id),
        ];
    const lotes = await Promise.allSettled(
      times.map((t) =>
        pegar<{ projects: ProjetoVercel[] }>(
          `https://api.vercel.com/v9/projects?limit=100${t ? `&${t.startsWith("team_") ? "teamId" : "slug"}=${encodeURIComponent(t)}` : ""}`,
          h,
        ),
      ),
    );
    const lidos = lotes.flatMap((l) => (l.status === "fulfilled" ? l.value.projects : []));
    const falha = lotes.find((l) => l.status === "rejected");
    if (!lidos.length && falha?.status === "rejected") throw falha.reason;
    const vistos = new Set<string>();
    const r = { projects: lidos.filter((p) => !vistos.has(p.id) && vistos.add(p.id)) };
    return r.projects.map((p) => {
      const prod = p.targets?.production;
      const dominio = prod?.alias?.find((a) => !a.endsWith(".vercel.app")) ?? prod?.alias?.[0] ?? prod?.url;
      const estado = prod?.readyState ?? p.latestDeployments?.[0]?.readyState;
      const quando = prod?.createdAt ?? p.latestDeployments?.[0]?.createdAt ?? p.updatedAt;
      return {
        provedor: "vercel" as const,
        id: p.id,
        nome: p.name,
        tipo: p.framework ? `Projeto ${p.framework}` : "Projeto",
        url: dominio ? `https://${dominio}` : undefined,
        painelUrl: "https://vercel.com/dashboard",
        estado: estado ? (nomeEstadoVercel[estado] ?? estado) : "Sem deploy",
        tom: tomVercel(estado),
        atualizadoEm: quando ? new Date(quando).toISOString() : undefined,
        repo: p.link?.type === "github" && p.link.org && p.link.repo ? `${p.link.org}/${p.link.repo}` : undefined,
      };
    });
  });
}

// ─── Netlify ───────────────────────────────────────────────────────────────

type SiteNetlify = {
  id: string;
  name: string;
  ssl_url?: string;
  url?: string;
  admin_url?: string;
  state?: string;
  updated_at?: string;
  published_deploy?: { published_at?: string; state?: string } | null;
  build_settings?: { repo_url?: string } | null;
};

export async function lerNetlify(): Promise<Leitura> {
  const chave = config.chaves.netlify;
  return ler("netlify", chave, async () => {
    const sites = await pegar<SiteNetlify[]>("https://api.netlify.com/api/v1/sites?per_page=100&filter=all", {
      Authorization: `Bearer ${chave}`,
    });
    return sites.map((s) => {
      const publicado = s.published_deploy?.state === "ready";
      return {
        provedor: "netlify" as const,
        id: s.id,
        nome: s.name,
        tipo: "Site",
        url: s.ssl_url || s.url,
        painelUrl: s.admin_url,
        estado: publicado ? "No ar" : s.published_deploy ? "Erro no deploy" : "Sem deploy",
        tom: publicado ? ("ok" as const) : s.published_deploy ? ("erro" as const) : ("neutro" as const),
        atualizadoEm: s.published_deploy?.published_at ?? s.updated_at,
        repo: repoDeUrl(s.build_settings?.repo_url),
      };
    });
  });
}

// ─── Cloudflare ────────────────────────────────────────────────────────────

type CfResposta<T> = { success: boolean; result: T };

export async function lerCloudflare(): Promise<Leitura> {
  const chave = config.chaves.cloudflare;
  return ler("cloudflare", chave, async () => {
    const h = { Authorization: `Bearer ${chave}` };
    const contas = await pegar<CfResposta<{ id: string; name: string }[]>>(
      "https://api.cloudflare.com/client/v4/accounts?per_page=50",
      h,
    );
    const itens: Recurso[] = [];
    for (const conta of contas.result) {
      const base = `https://api.cloudflare.com/client/v4/accounts/${conta.id}`;
      const [pages, workers] = await Promise.all([
        pegar<
          CfResposta<
            {
              id: string;
              name: string;
              subdomain?: string;
              domains?: string[];
              source?: { config?: { owner?: string; repo_name?: string } };
              latest_deployment?: { created_on?: string; latest_stage?: { status?: string } };
            }[]
          >
        >(`${base}/pages/projects?per_page=100`, h).catch(() => ({ success: false, result: [] })),
        pegar<CfResposta<{ id: string; modified_on?: string }[]>>(`${base}/workers/scripts`, h).catch(() => ({
          success: false,
          result: [],
        })),
      ]);
      for (const p of pages.result ?? []) {
        const st = p.latest_deployment?.latest_stage?.status;
        const dominio = p.domains?.find((d) => !d.endsWith(".pages.dev")) ?? p.subdomain;
        itens.push({
          provedor: "cloudflare",
          id: `pages:${p.name}`,
          nome: p.name,
          tipo: "Pages",
          url: dominio ? `https://${dominio}` : undefined,
          painelUrl: `https://dash.cloudflare.com/${conta.id}/pages/view/${p.name}`,
          estado: st === "success" ? "No ar" : st === "failure" ? "Erro no deploy" : st ? "Publicando" : "Sem deploy",
          tom: st === "success" ? "ok" : st === "failure" ? "erro" : st ? "alerta" : "neutro",
          atualizadoEm: p.latest_deployment?.created_on,
          repo: p.source?.config?.owner && p.source.config.repo_name ? `${p.source.config.owner}/${p.source.config.repo_name}` : undefined,
        });
      }
      for (const w of workers.result ?? []) {
        itens.push({
          provedor: "cloudflare",
          id: `worker:${w.id}`,
          nome: w.id,
          tipo: "Worker",
          painelUrl: `https://dash.cloudflare.com/${conta.id}/workers/services/view/${w.id}`,
          estado: "Publicado",
          tom: "ok",
          atualizadoEm: w.modified_on,
        });
      }
    }
    const zonas = await pegar<CfResposta<{ id: string; name: string; status: string; modified_on?: string }[]>>(
      "https://api.cloudflare.com/client/v4/zones?per_page=50",
      h,
    ).catch(() => ({ success: false, result: [] }));
    for (const z of zonas.result ?? []) {
      itens.push({
        provedor: "cloudflare",
        id: `zona:${z.name}`,
        nome: z.name,
        tipo: "Domínio",
        url: `https://${z.name}`,
        painelUrl: `https://dash.cloudflare.com/?zone=${z.name}`,
        estado: z.status === "active" ? "Ativo" : z.status,
        tom: z.status === "active" ? "ok" : "alerta",
        atualizadoEm: z.modified_on,
      });
    }
    return itens;
  });
}

// ─── Supabase ──────────────────────────────────────────────────────────────

export async function lerSupabase(): Promise<Leitura> {
  const chave = config.chaves.supabase;
  return ler("supabase", chave, async () => {
    const projetos = await pegar<{ id: string; ref?: string; name: string; region: string; status: string; created_at: string }[]>(
      "https://api.supabase.com/v1/projects",
      { Authorization: `Bearer ${chave}` },
    );
    return projetos.map((p) => {
      const ref = p.ref ?? p.id;
      const ativo = p.status === "ACTIVE_HEALTHY";
      const pausado = p.status.includes("PAUSE") || p.status === "INACTIVE";
      return {
        provedor: "supabase" as const,
        id: ref,
        nome: p.name,
        tipo: `Postgres · ${p.region}`,
        painelUrl: `https://supabase.com/dashboard/project/${ref}`,
        estado: ativo ? "No ar" : pausado ? "Pausado" : p.status.toLowerCase(),
        tom: ativo ? ("ok" as const) : pausado ? ("alerta" as const) : ("erro" as const),
        atualizadoEm: p.created_at,
        detalhe: `Criado em ${new Date(p.created_at).toLocaleDateString("pt-BR")}`,
      };
    });
  });
}

// ─── Neon ──────────────────────────────────────────────────────────────────

type ProjetoNeon = { id: string; name: string; region_id: string; created_at: string; updated_at: string };

export async function lerNeon(): Promise<Leitura> {
  const chave = config.chaves.neon;
  return ler("neon", chave, async () => {
    const h = { Authorization: `Bearer ${chave}` };
    const base = "https://console.neon.tech/api/v2";
    let projetos: ProjetoNeon[] = [];
    try {
      projetos = (await pegar<{ projects: ProjetoNeon[] }>(`${base}/projects?limit=100`, h)).projects;
    } catch {
      projetos = [];
    }
    // Contas em organização precisam do org_id.
    const orgs = await pegar<{ organizations: { id: string }[] }>(`${base}/users/me/organizations`, h).catch(() => ({
      organizations: [],
    }));
    for (const o of orgs.organizations) {
      const lote = await pegar<{ projects: ProjetoNeon[] }>(
        `${base}/projects?limit=100&org_id=${encodeURIComponent(o.id)}`,
        h,
      ).catch(() => ({ projects: [] }));
      for (const p of lote.projects) if (!projetos.some((x) => x.id === p.id)) projetos.push(p);
    }
    return projetos.map((p) => ({
      provedor: "neon" as const,
      id: p.id,
      nome: p.name,
      tipo: `Postgres · ${p.region_id.replace(/^aws-/, "")}`,
      painelUrl: `https://console.neon.tech/app/projects/${p.id}`,
      estado: "Ativo",
      tom: "ok" as const,
      atualizadoEm: p.updated_at,
    }));
  });
}

export async function lerTudo() {
  const [vercel, netlify, cloudflare, supabase, neon] = await Promise.all([
    lerVercel(),
    lerNetlify(),
    lerCloudflare(),
    lerSupabase(),
    lerNeon(),
  ]);
  return { vercel, netlify, cloudflare, supabase, neon };
}
