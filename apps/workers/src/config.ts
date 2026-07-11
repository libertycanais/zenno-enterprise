import { z } from "zod";
import { parseEnv } from "@zenno/config";

export const configSchema = z.object({
  ENVIRONMENT: z.enum(["development", "preview", "production"]).default("development"),
  SERVICE_NAME: z.string().min(1).default("zenno-workers"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type WorkerConfig = z.infer<typeof configSchema>;

/**
 * Typed Cloudflare Worker bindings. `DATABASE_URL` is secret-driven (provided
 * via `wrangler secret`, never committed) and required at runtime for the
 * idempotency boundary — validated fail-fast by @zenno/database.
 */
export interface Env {
  ENVIRONMENT?: string;
  SERVICE_NAME?: string;
  LOG_LEVEL?: string;
  DATABASE_URL?: string;
}

export function loadConfig(env: Env): WorkerConfig {
  return parseEnv(configSchema, env, "runtime configuration");
}
