import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Sora } from "next/font/google";
import { perfil } from "@/dados/perfil";
import "./globals.css";

const display = Sora({ subsets: ["latin"], variable: "--fonte-display" });
const texto = Inter({ subsets: ["latin"], variable: "--fonte-texto" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--fonte-mono" });

export const metadata: Metadata = {
  metadataBase: new URL(perfil.site),
  title: `${perfil.nome} · ${perfil.cargos[0]}`,
  description: perfil.apresentacao,
  openGraph: {
    title: perfil.nome,
    description: perfil.apresentacao,
    url: "/",
    type: "profile",
    locale: "pt_BR",
  },
};

export const viewport: Viewport = {
  themeColor: "#07070c",
};

/**
 * Marca o <html> com data-mouse quando um mouse (ou caneta) de verdade se
 * mexe. Os efeitos de passar o mouse dependem disso, e não de
 * (hover: hover) ou (any-hover: hover): em alguns PCs com Windows o Chrome
 * responde "não tem mouse" nessas perguntas mesmo com o mouse na mão. No
 * celular o dedo gera pointerType "touch" e a marca não entra, então o efeito
 * não gruda depois do toque. O movimento falso de mouse que alguns celulares
 * mandam logo depois do toque também é ignorado.
 */
const marcarMouse = `(function(){var t=0;addEventListener("touchstart",function(){t=Date.now()},{passive:true,capture:true});addEventListener("pointermove",function f(e){if(e.pointerType==="touch"||Date.now()-t<1500)return;document.documentElement.setAttribute("data-mouse","");removeEventListener("pointermove",f)},{passive:true})})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${texto.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: marcarMouse }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
