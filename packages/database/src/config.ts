import { z } from "zod";
import { parseEnv } from "@zenno/config";

const databaseEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1)
    .refine(
      (value) => /^postgres(ql)?:\/\//.test(value),
      "must be a postgres:// connection string",
    ),
});

export interface DatabaseConfig {
  url: string;
}

export interface DatabaseEnv {
  DATABASE_URL?: string;
}

/**
 * Fail-fast database configuration. Delegates to @zenno/config's `parseEnv`, so
 * the thrown error contains no secret material (never the connection string).
 */
export function loadDatabaseConfig(env: DatabaseEnv): DatabaseConfig {
  const parsed = parseEnv(databaseEnvSchema, env, "database configuration");
  return { url: parsed.DATABASE_URL };
}
