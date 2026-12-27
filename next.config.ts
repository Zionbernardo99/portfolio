import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
