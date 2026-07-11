import { z } from "zod";

/** Configuration error for the workers runtime (fail-fast). */
export class ConfigError extends Error {
  readonly details: unknown;
  constructor(message: string, details: unknown) {
    super(message);
    this.name = "ConfigError";
    this.details = details;
  }
}

export const configSchema = z.object({
  ENVIRONMENT: z.enum(["development", "preview", "production"]).default("development"),
  SERVICE_NAME: z.string().min(1).default("zenno-workers"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type WorkerConfig = z.infer<typeof configSchema>;

/** Typed Cloudflare Worker bindings (consumer needs vars only in B.2). */
export interface Env {
  ENVIRONMENT?: string;
  SERVICE_NAME?: string;
  LOG_LEVEL?: string;
}

export function loadConfig(env: Env): WorkerConfig {
  const result = configSchema.safeParse(env);
  if (!result.success) {
    throw new ConfigError("Invalid runtime configuration", result.error.flatten());
  }
  return result.data;
}
