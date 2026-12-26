import "server-only";
import { unstable_cache } from "next/cache";
import { projetos as projetosDoArquivo, type Projeto } from "@/dados/perfil";
import { bancoConfigurado } from "@/painel/config";
import { projetosDoPortfolio } from "@/painel/dados";

const EM_DESENVOLVIMENTO = new Set(["ideia", "em_andamento", "pausado"]);

/** Projetos do portfólio vindos do painel, já no formato das seções do site. */
const doPainel = unstable_cache(
  async (): Promise<Projeto[]> => {
    const lista = await projetosDoPortfolio();
    return lista.map((p) => ({
      titulo: p.nome,
      resumo: p.resumo,
      descricao: p.descricao,
      imagens: p.imagens,
      capa: p.capa || undefined,
      categoria: p.categoria || "Web",
      tecnologias: p.tecnologias,
      ano: p.ano || undefined,
      link: p.site_url || undefined,
      destaque: p.destaque || undefined,
      status: EM_DESENVOLVIMENTO.has(p.situacao) ? "Em desenvolvimento" : undefined,
      funcionalidades: p.funcionalidades.length ? p.funcionalidades : undefined,
    }));
  },
  ["portfolio-projetos-v1"],
  { tags: ["portfolio"], revalidate: 3600 },
);

/**
 * Se o painel não estiver configurado ou o banco não responder, o site
 * continua no ar com a lista que está em src/dados/perfil.ts.
 */
export async function obterProjetos(): Promise<Projeto[]> {
  if (!bancoConfigurado()) return projetosDoArquivo;
  try {
    const lista = await doPainel();
    return lista.length ? lista : projetosDoArquivo;
  } catch (e) {
    console.error("Portfólio: usando a lista do arquivo porque o painel não respondeu.", e instanceof Error ? e.message : "");
    return projetosDoArquivo;
  }
}
