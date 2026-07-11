import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { Transaction } from "@electric-sql/pglite";
import {
  createTestDatabase,
  WORKSPACE_A,
  WORKSPACE_B,
  FIXTURE_TABLE,
  type TestDatabase,
} from "./harness";

let h: TestDatabase;

beforeAll(async () => {
  h = await createTestDatabase();
});
afterAll(async () => {
  await h.close();
});

/** Run a transaction as the non-superuser tenant role, with optional context. */
async function asTenant<T>(
  workspaceId: string | null,
  fn: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return h.client.transaction(async (tx) => {
    await tx.query("set local role app_tenant");
    if (workspaceId !== null) {
      await tx.query("select app.set_tenant_context($1::uuid)", [workspaceId]);
    }
    return fn(tx);
  });
}

async function leaks(read: () => Promise<{ rows: unknown[] }>): Promise<boolean> {
  try {
    const result = await read();
    return result.rows.length > 0;
  } catch {
    return false; // an error is a fail-closed outcome
  }
}

describe("RLS tenant isolation (8 cases)", () => {
  it("1. workspace A can read its own rows", async () => {
    const result = await asTenant(WORKSPACE_A, (tx) =>
      tx.query<{ data: string }>(`select data from ${FIXTURE_TABLE}`),
    );
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.data).toBe("a-data");
  });

  it("2. workspace A cannot read workspace B rows", async () => {
    const result = await asTenant(WORKSPACE_A, (tx) =>
      tx.query<{ data: string }>(`select data from ${FIXTURE_TABLE}`),
    );
    expect(result.rows.every((r) => r.data === "a-data")).toBe(true);
  });

  it("3. workspace A cannot update workspace B rows", async () => {
    const result = await asTenant(WORKSPACE_A, (tx) =>
      tx.query(`update ${FIXTURE_TABLE} set data = 'hacked' where workspace_id = $1::uuid`, [
        WORKSPACE_B,
      ]),
    );
    expect(result.affectedRows).toBe(0);
  });

  it("4. workspace A cannot delete workspace B rows", async () => {
    const result = await asTenant(WORKSPACE_A, (tx) =>
      tx.query(`delete from ${FIXTURE_TABLE} where workspace_id = $1::uuid`, [WORKSPACE_B]),
    );
    expect(result.affectedRows).toBe(0);
  });

  it("5. workspace A cannot insert a row claiming workspace B", async () => {
    await expect(
      asTenant(WORKSPACE_A, (tx) =>
        tx.query(`insert into ${FIXTURE_TABLE} (workspace_id, data) values ($1::uuid, 'x')`, [
          WORKSPACE_B,
        ]),
      ),
    ).rejects.toThrow();
  });

  it("6. missing tenant context fails closed", async () => {
    const leaked = await leaks(() =>
      asTenant(null, (tx) => tx.query(`select data from ${FIXTURE_TABLE}`)),
    );
    expect(leaked).toBe(false);
  });

  it("7. malformed tenant context fails closed", async () => {
    const leaked = await leaks(() =>
      h.client.transaction(async (tx) => {
        await tx.query("set local role app_tenant");
        await tx.query("select set_config('app.workspace_id', 'not-a-uuid', true)");
        return tx.query(`select data from ${FIXTURE_TABLE}`);
      }),
    );
    expect(leaked).toBe(false);
  });

  it("8. tenant context does not leak into another transaction", async () => {
    await asTenant(WORKSPACE_A, (tx) => tx.query(`select data from ${FIXTURE_TABLE}`));
    const leaked = await leaks(() =>
      asTenant(null, (tx) => tx.query(`select data from ${FIXTURE_TABLE}`)),
    );
    expect(leaked).toBe(false);
  });
});
