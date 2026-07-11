import { PGlite } from "@electric-sql/pglite";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { SET_TENANT_CONTEXT_FUNCTION_SQL, tenantIsolationPolicySql } from "../../src/db/contracts";

/**
 * In-process Postgres (PGlite) test harness. It applies the SAME canonical
 * contracts used in production (set_tenant_context function + RLS policy
 * template) so the harness proves the real SQL security semantics. RLS is
 * exercised through a non-superuser role (`app_tenant`), because superusers
 * bypass RLS — exactly the production posture (the Worker connects as a
 * non-superuser role, never as service_role).
 */
export const WORKSPACE_A = "00000000-0000-0000-0000-00000000000a";
export const WORKSPACE_B = "00000000-0000-0000-0000-00000000000b";
export const FIXTURE_TABLE = "public.rls_fixture";

const SETUP_SQL = `
${SET_TENANT_CONTEXT_FUNCTION_SQL}

create schema if not exists infra;
create table if not exists infra.idempotency_keys (
  workspace_id uuid not null,
  event_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (workspace_id, event_id)
);

create table if not exists ${FIXTURE_TABLE} (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  data text not null
);

${tenantIsolationPolicySql(FIXTURE_TABLE)}
${tenantIsolationPolicySql("infra.idempotency_keys")}

do $$ begin
  if not exists (select from pg_roles where rolname = 'app_tenant') then
    create role app_tenant nologin;
  end if;
end $$;
grant usage on schema app to app_tenant;
grant usage on schema infra to app_tenant;
grant usage on schema public to app_tenant;
grant execute on function app.set_tenant_context(uuid) to app_tenant;
grant select, insert, update, delete on ${FIXTURE_TABLE} to app_tenant;
grant select, insert, update, delete on infra.idempotency_keys to app_tenant;
`;

export interface TestDatabase {
  client: PGlite;
  db: PgliteDatabase<Record<string, never>>;
  close: () => Promise<void>;
}

export async function createTestDatabase(): Promise<TestDatabase> {
  const client = new PGlite();
  await client.exec(SETUP_SQL);
  // Seed fixture as superuser (RLS bypassed for setup only).
  await client.exec(
    `insert into ${FIXTURE_TABLE} (workspace_id, data) values ('${WORKSPACE_A}'::uuid, 'a-data'), ('${WORKSPACE_B}'::uuid, 'b-data');`,
  );
  const db = drizzle(client);
  return { client, db, close: () => client.close() };
}
