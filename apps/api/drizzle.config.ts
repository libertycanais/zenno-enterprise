import { defineConfig } from "drizzle-kit";

/**
 * Drizzle Kit configuration. Schema discovery and migration output are explicit.
 * No product migrations are generated in this phase — this only wires the tool.
 * The database URL is read from the environment (never committed).
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle/migrations",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
