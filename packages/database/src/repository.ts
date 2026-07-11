import type { TenantContext } from "@zenno/security";
import { withTenantTransaction, type TenantDb, type TenantTx } from "./transaction";

/**
 * Repository foundation. NO generic CRUD, NO `BaseRepository<T>` magic — only
 * the tenant-aware transaction boundary. Concrete domain repositories extend
 * this and MUST perform tenant data access through `withTenant`, which sets the
 * transaction-local tenant context so RLS applies. Unscoped access is thereby
 * structurally discouraged.
 */
export abstract class TenantRepository {
  protected constructor(private readonly db: TenantDb) {}

  protected withTenant<T>(context: TenantContext, work: (tx: TenantTx) => Promise<T>): Promise<T> {
    return withTenantTransaction(this.db, context, work);
  }
}
