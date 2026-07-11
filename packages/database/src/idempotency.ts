import { sql } from "drizzle-orm";
import type { TenantContext } from "@zenno/security";
import type { AcceptanceOutcome } from "@zenno/types";
import { withTenantTransaction, type TenantDb } from "./transaction";

function isUniqueViolation(error: unknown): boolean {
  const code = (error as { code?: unknown }).code;
  if (code === "23505") return true;
  const message = error instanceof Error ? error.message : String(error);
  return /duplicate key value|unique constraint/i.test(message);
}

/**
 * Tenant-aware idempotency. Uniqueness is `(workspace_id, event_id)` and the
 * DATABASE is the final concurrency authority — the insert runs inside a
 * savepoint so a unique violation resolves to `duplicate` without aborting the
 * surrounding transaction. Executes through the approved tenant boundary.
 */
export async function recordEvent(
  db: TenantDb,
  context: TenantContext,
  eventId: string,
): Promise<AcceptanceOutcome> {
  return withTenantTransaction(db, context, async (tx) => {
    try {
      await tx.transaction(async (savepoint) => {
        await savepoint.execute(
          sql`insert into infra.idempotency_keys (workspace_id, event_id) values (${context.workspaceId}::uuid, ${eventId}::uuid)`,
        );
      });
      return "accepted";
    } catch (error) {
      if (isUniqueViolation(error)) return "duplicate";
      throw error;
    }
  });
}
