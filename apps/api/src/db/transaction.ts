import { sql, type SQL } from "drizzle-orm";
import { validateTenantContext, type TenantContext } from "./tenant-context";

/**
 * Minimal structural view of a Drizzle transaction/database, so the tenant
 * boundary works identically over the production driver (postgres.js) and the
 * test driver (PGlite) without leaking driver-specific types.
 */
export interface TenantTx {
  execute(query: SQL): Promise<unknown>;
  transaction<T>(fn: (tx: TenantTx) => Promise<T>): Promise<T>;
}

export interface TenantDb {
  transaction<T>(fn: (tx: TenantTx) => Promise<T>): Promise<T>;
}

export interface TransactionLogger {
  error(message: string, fields?: Record<string, unknown>): void;
}

/**
 * The single approved boundary for tenant data access. It:
 *   1. validates the tenant context (fail closed),
 *   2. opens a transaction,
 *   3. sets the transaction-local tenant context (RLS then applies),
 *   4. runs the callback,
 *   5. commits, or rolls back on failure.
 *
 * There is no automatic retry — a failed transaction rolls back and rethrows.
 */
export async function withTenantTransaction<T>(
  db: TenantDb,
  context: TenantContext,
  callback: (tx: TenantTx) => Promise<T>,
  logger?: TransactionLogger,
): Promise<T> {
  const validated = validateTenantContext(context);
  try {
    return await db.transaction(async (tx) => {
      await tx.execute(sql`select app.set_tenant_context(${validated.workspaceId}::uuid)`);
      return callback(tx);
    });
  } catch (error) {
    logger?.error("tenant_transaction_failed", {
      workspaceId: validated.workspaceId,
      requestId: validated.requestId,
      name: error instanceof Error ? error.name : "Error",
      message: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}
