import { json, opcoes } from "@/painel/http";
import { metadadosRecurso } from "@/painel/oauth";

export const dynamic = "force-dynamic";
export const GET = () => json(metadadosRecurso());
export const OPTIONS = opcoes;
