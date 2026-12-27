import type { Metadata } from "next";
import "./painel.css";

export const metadata: Metadata = {
  title: "Painel · Zion",
  robots: { index: false, follow: false, nocache: true },
};

export default function LayoutPainel({ children }: { children: React.ReactNode }) {
  return <div className="painel min-h-dvh bg-fundo font-sans text-texto antialiased">{children}</div>;
}
