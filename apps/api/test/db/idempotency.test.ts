import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { recordEvent } from "../../src/db/idempotency";
import type { TenantDb } from "../../src/db/transaction";
import { createTestDatabase, WORKSPACE_A, WORKSPACE_B, type TestDatabase } from "./harness";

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
  source: "queue" as const,
});
const EVENT_1 = "10000000-0000-0000-0000-000000000001";
const EVENT_2 = "10000000-0000-0000-0000-000000000002";

describe("idempotency (tenant-aware, database-authoritative)", () => {
  it("accepts a first event and detects the duplicate", async () => {
    expect(await recordEvent(tdb, ctx(WORKSPACE_A), EVENT_1)).toBe("accepted");
    expect(await recordEvent(tdb, ctx(WORKSPACE_A), EVENT_1)).toBe("duplicate");
  });

  it("treats the same eventId in a different workspace as accepted", async () => {
    expect(await recordEvent(tdb, ctx(WORKSPACE_B), EVENT_1)).toBe("accepted");
  });

  it("produces exactly one accepted result under concurrent duplicate attempts", async () => {
    const outcomes = await Promise.all([
      recordEvent(tdb, ctx(WORKSPACE_A), EVENT_2),
      recordEvent(tdb, ctx(WORKSPACE_A), EVENT_2),
    ]);
    expect(outcomes.filter((o) => o === "accepted")).toHaveLength(1);
    expect(outcomes.filter((o) => o === "duplicate")).toHaveLength(1);
  });
});
