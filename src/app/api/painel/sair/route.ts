import { NextResponse } from "next/server";
import { config } from "@/painel/config";
import { apagarSessao } from "@/painel/sessao";

/** Só POST, para um link ou imagem de fora não conseguir deslogar. */
export async function POST() {
  await apagarSessao();
  return NextResponse.redirect(new URL("/painel/entrar?saiu=1", config.url), 303);
}
