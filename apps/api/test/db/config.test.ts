import { describe, it, expect } from "vitest";
import { loadDatabaseConfig, DatabaseConfigError } from "../../src/db/config";

describe("database configuration", () => {
  it("fails fast when DATABASE_URL is missing", () => {
    expect(() => loadDatabaseConfig({})).toThrow(DatabaseConfigError);
  });

  it("rejects a non-postgres URL", () => {
    expect(() => loadDatabaseConfig({ DATABASE_URL: "mysql://localhost/db" })).toThrow(
      DatabaseConfigError,
    );
  });

  it("does not leak the provided value in the error", () => {
    try {
      loadDatabaseConfig({ DATABASE_URL: "not-a-url-topsecretcredential" });
      throw new Error("expected to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(DatabaseConfigError);
      expect((error as Error).message).not.toContain("topsecretcredential");
    }
  });

  it("accepts a valid postgres URL", () => {
    const config = loadDatabaseConfig({ DATABASE_URL: "postgres://u:p@host:6543/db" });
    expect(config.url).toBe("postgres://u:p@host:6543/db");
  });
});
