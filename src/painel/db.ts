import "server-only";
import postgres from "postgres";
import { config } from "./config";

const global = globalThis as unknown as { __painelSql?: postgres.Sql };

/**
 * Conexão única por instância. "prepare: false" porque o pooler de transação
 * do Supabase não guarda comandos preparados entre conexões.
 */
export function sql() {
  if (!config.bancoUrl) throw new Error("DATABASE_URL não configurada.");
  if (!global.__painelSql) {
    const local = /@(localhost|127\.0\.0\.1)[:/]|host=\//.test(config.bancoUrl);
    global.__painelSql = postgres(config.bancoUrl, {
      prepare: false,
      max: 3,
      idle_timeout: 20,
      connect_timeout: 10,
      ssl: local ? false : "require",
      transform: { undefined: null },
    });
  }
  return global.__painelSql;
}
