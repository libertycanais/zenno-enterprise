/**
 * Canonical PostgreSQL infrastructure contracts for tenant isolation.
 *
 * SECURITY MODEL: tenant context is stored in a **transaction-local** GUC
 * (`set_config(..., is_local => true)`). It MUST NOT be a session-global
 * setting: on the Supabase transaction pooler a physical connection is shared
 * across tenants, so a session-global tenant value could leak between tenants.
 * Transaction-local scope guarantees the value lives only for the current
 * transaction and cannot bleed into another.
 */
export const TENANT_CONTEXT_GUC = "app.workspace_id";

/** Creates the `app` schema and the transaction-local tenant-context setter. */
export const SET_TENANT_CONTEXT_FUNCTION_SQL = `
create schema if not exists app;
create or replace function app.set_tenant_context(workspace_id uuid)
returns void
language sql
as $$
  select set_config('${TENANT_CONTEXT_GUC}', workspace_id::text, true);
$$;
`;

/**
 * Canonical row-level-security policy for any tenant-scoped table. The same
 * expression is reused everywhere; repository code is NEVER a substitute for
 * this policy. `FORCE ROW LEVEL SECURITY` ensures the policy applies even to
 * the table owner.
 */
export function tenantIsolationPolicySql(table: string, policyName = "tenant_isolation"): string {
  return `
alter table ${table} enable row level security;
alter table ${table} force row level security;
drop policy if exists ${policyName} on ${table};
create policy ${policyName} on ${table}
  using (workspace_id = current_setting('${TENANT_CONTEXT_GUC}', true)::uuid)
  with check (workspace_id = current_setting('${TENANT_CONTEXT_GUC}', true)::uuid);
`;
}
