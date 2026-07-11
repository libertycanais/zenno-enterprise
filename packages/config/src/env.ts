import type { z } from "zod";

/** Configuration error — never carries the offending value (may hold secrets). */
export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

/**
 * Fail-fast environment parsing primitive. Each deployable owns its own schema
 * and calls this; there is NO global config object. On failure the error is
 * safe — it never includes the parsed values (which may contain secrets).
 */
export function parseEnv<Schema extends z.ZodTypeAny>(
  schema: Schema,
  env: unknown,
  label = "configuration",
): z.infer<Schema> {
  const result = schema.safeParse(env);
  if (!result.success) {
    throw new ConfigError(`Invalid ${label}: one or more values are missing or malformed`);
  }
  return result.data;
}
