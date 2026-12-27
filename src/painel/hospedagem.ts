import "server-only";
import type { Provedor } from "./dados";

export type Hospedagem = { provedor: Extract<Provedor, "vercel" | "netlify" | "cloudflare"> | null; servidor: string };

/**
 * Descobre onde o site está hospedado olhando o endereço e, se não der, o
 * cabeçalho que o servidor devolve. A resposta fica guardada por um dia.
 */
export async function hospedagemDoSite(url: string): Promise<Hospedagem | null> {
  let endereco: URL;
  try {
    endereco = new URL(url);
  } catch {
    return null;
  }
  if (endereco.protocol !== "https:" && endereco.protocol !== "http:") return null;
  const host = endereco.hostname.toLowerCase();
  // Só nomes públicos: nada de IP direto, localhost ou rede interna.
  if (/^[\d.]+$|^\[|localhost$|\.local$|\.internal$/.test(host) || !host.includes(".")) return null;
  if (host.endsWith(".vercel.app")) return { provedor: "vercel", servidor: "Vercel" };
  if (host.endsWith(".netlify.app")) return { provedor: "netlify", servidor: "Netlify" };
  if (host.endsWith(".pages.dev") || host.endsWith(".workers.dev")) return { provedor: "cloudflare", servidor: "Cloudflare" };

  try {
    const r = await fetch(endereco.origin, {
      method: "HEAD",
      redirect: "manual",
      next: { revalidate: 86_400 },
      signal: AbortSignal.timeout(2500),
    });
    const h = r.headers;
    const servidor = h.get("server") ?? "";
    if (h.has("x-vercel-id") || /vercel/i.test(servidor)) return { provedor: "vercel", servidor: "Vercel" };
    if (h.has("x-nf-request-id") || /netlify/i.test(servidor)) return { provedor: "netlify", servidor: "Netlify" };
    if (h.has("cf-ray") || /cloudflare/i.test(servidor)) return { provedor: "cloudflare", servidor: "Cloudflare" };
    return { provedor: null, servidor: servidor ? "Servidor próprio" : "Não identificado" };
  } catch {
    return null;
  }
}
