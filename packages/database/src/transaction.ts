import { sql, type SQL } from "drizzle-orm";
import { validateTenantContext, type TenantContext } from "@zenno/security";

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
 * The single approved boundary for tenant data access:
 *   1. validate the tenant context (fail closed),
 *   2. open a transaction,
 *   3. set the transaction-local tenant context (RLS then applies),
 *   4. run the callback,
 *   5. commit, or roll back on failure.
 * No automatic retry — a failed transaction rolls back and rethrows.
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
