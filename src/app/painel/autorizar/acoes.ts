"use server";

import { redirect } from "next/navigation";
import { acharCliente, criarCodigo, redirectValido } from "@/painel/oauth";
import { exigirDono } from "@/painel/sessao";
import { config } from "@/painel/config";

export async function responder(f: FormData) {
  await exigirDono();
  const clientId = String(f.get("client_id") ?? "");
  const redirectUri = String(f.get("redirect_uri") ?? "");
  const desafio = String(f.get("code_challenge") ?? "");
  const state = String(f.get("state") ?? "");
  const cliente = await acharCliente(clientId);
  // Confere tudo de novo: o formulário poderia ter sido alterado.
  if (!cliente || !cliente.redirect_uris.includes(redirectUri) || !redirectValido(redirectUri)) redirect("/painel/conector");
  if (!/^[A-Za-z0-9_-]{43}$/.test(desafio)) redirect("/painel/conector");

  const destino = new URL(redirectUri);
  if (f.get("decisao") === "permitir") destino.searchParams.set("code", await criarCodigo(clientId, redirectUri, desafio));
  else destino.searchParams.set("error", "access_denied");
  if (state) destino.searchParams.set("state", state);
  destino.searchParams.set("iss", config.url);
  redirect(destino.toString());
}
