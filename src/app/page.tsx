import { Competencias } from "@/components/competencias";
import { Contato, Rodape } from "@/components/contato";
import { Cursos } from "@/components/cursos";
import { Experiencias } from "@/components/experiencias";
import { Fundo } from "@/components/fundo";
import { Habilidades } from "@/components/habilidades";
import { Hero } from "@/components/hero";
import { InteligenciaArtificial } from "@/components/inteligencia-artificial";
import { Movimento } from "@/components/movimento";
import { Navegacao } from "@/components/navegacao";
import { Projetos } from "@/components/projetos";
import { Sobre } from "@/components/sobre";
import { ferramentas, linguagens, montarNumeros } from "@/dados/perfil";
import { obterProjetos } from "@/lib/projetos-publicos";
import { iconeMarca } from "@/lib/icones";

/** Regera de hora em hora, e na hora quando o painel muda um projeto do portfólio. */
export const revalidate = 3600;

export default async function Pagina() {
  const projetos = await obterProjetos();
  return (
    <Movimento>
      <Fundo />
      <Navegacao />
      <main>
        <Hero />
        <Sobre numeros={montarNumeros(projetos.filter((p) => !p.status).length)} />
        <Experiencias />
        <Projetos projetos={projetos} />
        <Habilidades
          linguagens={linguagens.map((l) => ({ nome: l.nome, uso: l.uso, detalhe: l.detalhe, svg: iconeMarca(l.icone) }))}
          ferramentas={ferramentas.map((f) => ({ nome: f.nome, svg: iconeMarca(f.icone) }))}
        />
        <InteligenciaArtificial />
        <Cursos />
        <Competencias />
        <Contato />
      </main>
      <Rodape />
    </Movimento>
  );
}
