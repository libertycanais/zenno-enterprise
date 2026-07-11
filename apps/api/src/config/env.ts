import { z } from "zod";
import { ConfigError } from "./errors";

/**
 * Runtime configuration schema. Parsed from the Cloudflare Worker `env` on each
 * request (Workers are stateless — there is no process-level env). Fail-fast:
 * an invalid runtime configuration throws before any handler runs.
 */
export const configSchema = z.object({
  ENVIRONMENT: z.enum(["development", "preview", "production"]).default("development"),
  SERVICE_NAME: z.string().min(1).default("zenno-api"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type AppConfig = z.infer<typeof configSchema>;

/**
 * Typed Cloudflare Worker bindings. Only non-secret vars exist in B.2; resource
 * bindings (Queues/KV/DO) are added in the phases that require them.
 */
export interface Env {
  ENVIRONMENT?: string;
  SERVICE_NAME?: string;
  LOG_LEVEL?: string;
}

export function loadConfig(env: Env): AppConfig {
  const result = configSchema.safeParse(env);
  if (!result.success) {
    throw new ConfigError("Invalid runtime configuration", result.error.flatten());
  }
  return result.data;
}
