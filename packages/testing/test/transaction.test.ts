import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { sql } from "drizzle-orm";
import { withTenantTransaction, type TenantDb } from "@zenno/database";
import { createTestDatabase, WORKSPACE_A, WORKSPACE_B, type TestDatabase } from "../src/harness";

let h: TestDatabase;
let tdb: TenantDb;

beforeAll(async () => {
  h = await createTestDatabase();
  tdb = h.db as unknown as TenantDb;
});
afterAll(async () => {
  await h.close();
});

const ctx = (workspaceId: string) => ({
  workspaceId,
  requestId: "req-1",
  source: "system" as const,
});

async function currentWorkspace(tx: { execute(q: ReturnType<typeof sql>): Promise<unknown> }) {
  const result = (await tx.execute(
    sql`select current_setting('app.workspace_id', true) as ws`,
  )) as {
    rows: Array<{ ws: string | null }>;
  };
  return result.rows[0]?.ws ?? null;
}

describe("withTenantTransaction", () => {
  it("sets the transaction-local tenant context before the callback runs", async () => {
    const seen = await withTenantTransaction(tdb, ctx(WORKSPACE_A), (tx) => currentWorkspace(tx));
    expect(seen).toBe(WORKSPACE_A);
  });

  it("does not leak tenant context across transactions", async () => {
    await withTenantTransaction(tdb, ctx(WORKSPACE_A), (tx) => currentWorkspace(tx));
    const seenB = await withTenantTransaction(tdb, ctx(WORKSPACE_B), (tx) => currentWorkspace(tx));
    expect(seenB).toBe(WORKSPACE_B);
  });

  it("rolls back and rethrows on callback failure", async () => {
    await expect(
      withTenantTransaction(tdb, ctx(WORKSPACE_A), async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
  });

  it("validates context (empty workspaceId fails closed)", async () => {
    await expect(withTenantTransaction(tdb, ctx(""), async () => "unreachable")).rejects.toThrow();
  });
});
