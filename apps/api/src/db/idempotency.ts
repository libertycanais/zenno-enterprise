import { sql } from "drizzle-orm";
import { withTenantTransaction, type TenantDb } from "./transaction";
import type { TenantContext } from "./tenant-context";

export type IdempotencyOutcome = "accepted" | "duplicate";

function isUniqueViolation(error: unknown): boolean {
  const code = (error as { code?: unknown }).code;
  if (code === "23505") return true;
  const message = error instanceof Error ? error.message : String(error);
  return /duplicate key value|unique constraint/i.test(message);
}

/**
 * Tenant-aware idempotency boundary. Uniqueness is `(workspace_id, event_id)`
 * and the DATABASE is the final concurrency authority — the insert is attempted
 * inside a savepoint so a unique violation (a concurrent/duplicate delivery)
 * resolves to `duplicate` without aborting the surrounding transaction. No
 * in-memory Set/Map, no Redis.
 */
export async function recordEvent(
  db: TenantDb,
  context: TenantContext,
  eventId: string,
): Promise<IdempotencyOutcome> {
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
