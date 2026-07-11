import { z } from "zod";

/** Database configuration error. Never includes the connection string (it may carry credentials). */
export class DatabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseConfigError";
  }
}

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
 * Fail-fast database configuration. On failure the thrown error contains no
 * secret material — only that `DATABASE_URL` is missing or malformed.
 */
export function loadDatabaseConfig(env: DatabaseEnv): DatabaseConfig {
  const result = databaseEnvSchema.safeParse(env);
  if (!result.success) {
    throw new DatabaseConfigError(
      "Invalid database configuration: DATABASE_URL is missing or is not a postgres:// URL",
    );
  }
  return { url: result.data.DATABASE_URL };
}
