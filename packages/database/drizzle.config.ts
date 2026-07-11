import { defineConfig } from "drizzle-kit";

/**
 * Drizzle Kit configuration for @zenno/database. Schema discovery and migration
 * output are explicit. No product migrations are generated in this phase.
 * The database URL is read from the environment (never committed).
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./migrations",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
