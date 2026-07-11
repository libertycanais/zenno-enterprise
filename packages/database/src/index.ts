// Public API of @zenno/database (Baseline-approved home for the Drizzle
// implementation, ADR-Z003). Internal files are not importable from consumers
// (package `exports` exposes only this entry).
export { loadDatabaseConfig, type DatabaseConfig, type DatabaseEnv } from "./config";
export { createDatabase, type Database, type DatabaseHandle } from "./client";
export {
  withTenantTransaction,
  type TenantDb,
  type TenantTx,
  type TransactionLogger,
} from "./transaction";
export { recordEvent } from "./idempotency";
export { TenantRepository } from "./repository";
export { databasePing, type Pingable } from "./readiness";
export { createDatabaseIdempotencyAcceptor } from "./acceptor";
export {
  TENANT_CONTEXT_GUC,
  SET_TENANT_CONTEXT_FUNCTION_SQL,
  tenantIsolationPolicySql,
} from "./contracts";
export { infra, idempotencyKeys } from "./schema";
