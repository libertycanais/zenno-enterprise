import { z } from "zod";
import { parseEnv } from "@zenno/config";

/**
 * Runtime configuration schema. Parsed from the Cloudflare Worker `env` on each
 * request (Workers are stateless — no process-level env). Fail-fast via the
 * shared `parseEnv` primitive (safe errors, no secret values leaked).
 */
export const configSchema = z.object({
  ENVIRONMENT: z.enum(["development", "preview", "production"]).default("development"),
  SERVICE_NAME: z.string().min(1).default("zenno-api"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type AppConfig = z.infer<typeof configSchema>;

export interface Env {
  ENVIRONMENT?: string;
  SERVICE_NAME?: string;
  LOG_LEVEL?: string;
}

export function loadConfig(env: Env): AppConfig {
  return parseEnv(configSchema, env, "runtime configuration");
}
