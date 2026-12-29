import type { NextConfig } from "next";

// Cabeçalhos de segurança em todas as páginas: ninguém coloca o site dentro
// de um iframe (protege a tela de permissão do conector), o navegador não
// "adivinha" tipos de arquivo e links externos não levam o endereço completo.
const seguranca = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: seguranca },
      // O medidor da VPS abre como texto no navegador, para dar para ler o código.
      { source: "/vps/:arquivo*", headers: [{ key: "Content-Type", value: "text/plain; charset=utf-8" }] },
    ];
  },
  images: {
    qualities: [75, 90],
  },
  experimental: {
    // Voltar para uma tela do painel já aberta nos últimos 30 s é instantâneo.
    // As ações do painel chamam revalidatePath, que limpa esse cache na hora.
    staleTimes: { dynamic: 30 },
  },
};

export default nextConfig;
