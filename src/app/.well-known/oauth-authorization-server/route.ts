import { json, opcoes } from "@/painel/http";
import { metadadosServidor } from "@/painel/oauth";

export const dynamic = "force-dynamic";
export const GET = () => json(metadadosServidor());
export const OPTIONS = opcoes;
