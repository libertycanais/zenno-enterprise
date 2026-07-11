import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { sql, type SQL } from "drizzle-orm";
import { databasePing, type Pingable } from "../../src/db/readiness";
import { createTestDatabase, type TestDatabase } from "./harness";

let h: TestDatabase;

beforeAll(async () => {
  h = await createTestDatabase();
});
afterAll(async () => {
  await h.close();
});

describe("database readiness ping", () => {
  it("returns true against a live database", async () => {
    expect(await databasePing(h.db as unknown as Pingable)).toBe(true);
  });

  it("returns false (never throws) when the database errors", async () => {
    const broken: Pingable = {
      execute: (_query: SQL) => Promise.reject(new Error("connection refused")),
    };
    expect(await databasePing(broken)).toBe(false);
    // keep sql imported/used for type parity with production callers
    expect(typeof sql).toBe("function");
  });
});
