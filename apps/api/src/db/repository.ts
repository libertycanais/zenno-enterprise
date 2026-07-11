import { withTenantTransaction, type TenantDb, type TenantTx } from "./transaction";
import type { TenantContext } from "./tenant-context";

/**
 * Repository foundation. Deliberately provides NO generic CRUD and NO
 * `BaseRepository<T>` magic — only the tenant-aware transaction boundary.
 * Concrete domain repositories (future phases) extend this and MUST perform
 * tenant data access through `withTenant`, which sets the transaction-local
 * tenant context so RLS applies. Direct, unscoped database access is thereby
 * structurally discouraged.
 */
export abstract class TenantRepository {
  protected constructor(private readonly db: TenantDb) {}

  protected withTenant<T>(context: TenantContext, work: (tx: TenantTx) => Promise<T>): Promise<T> {
    return withTenantTransaction(this.db, context, work);
  }
}
