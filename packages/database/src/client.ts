import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import type { DatabaseConfig } from "./config";

/**
 * Drizzle database handle (driver-agnostic at the type level so tests can
 * substitute an equivalent Drizzle instance and a future phase can swap the
 * driver — e.g. Hyperdrive + node-postgres — without touching callers).
 */
export type Database = PostgresJsDatabase<Record<string, never>>;

export interface DatabaseHandle {
  db: Database;
  close: () => Promise<void>;
}

/**
 * Creates a Drizzle client over postgres.js against the Supabase transaction
 * pooler. `prepare: false` is required by the pooler; connections are
 * short-lived and created within request scope — no persistent process-local
 * pool (Cloudflare Workers are stateless/ephemeral). The client is NOT a global
 * singleton and is never tied to tenant context (tenant context is explicit).
 */
export function createDatabase(config: DatabaseConfig): DatabaseHandle {
  const sql = postgres(config.url, { prepare: false, max: 1 });
  const db = drizzle(sql);
  return {
    db,
    close: () => sql.end({ timeout: 5 }),
  };
}
