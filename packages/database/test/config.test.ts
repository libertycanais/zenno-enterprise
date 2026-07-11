import { describe, it, expect } from "vitest";
import { loadDatabaseConfig } from "../src/config";
import { ConfigError } from "@zenno/config";

describe("database configuration", () => {
  it("fails fast when DATABASE_URL is missing", () => {
    expect(() => loadDatabaseConfig({})).toThrow(ConfigError);
  });

  it("rejects a non-postgres URL", () => {
    expect(() => loadDatabaseConfig({ DATABASE_URL: "mysql://localhost/db" })).toThrow(ConfigError);
  });

  it("does not leak the provided value in the error", () => {
    try {
      loadDatabaseConfig({ DATABASE_URL: "not-a-url-topsecretcredential" });
      throw new Error("expected to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      expect((error as Error).message).not.toContain("topsecretcredential");
    }
  });

  it("accepts a valid postgres URL", () => {
    expect(loadDatabaseConfig({ DATABASE_URL: "postgres://u:p@host:6543/db" }).url).toBe(
      "postgres://u:p@host:6543/db",
    );
  });
});
