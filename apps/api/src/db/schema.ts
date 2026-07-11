import { pgSchema, uuid, timestamp, primaryKey } from "drizzle-orm/pg-core";

/**
 * Infrastructure schema. This is NOT a product domain. The only table is the
 * idempotency ledger — justified because tenant-aware event idempotency must be
 * enforced by the database (concurrency authority), and it is reused by every
 * future consumer rather than being domain-specific.
 */
export const infra = pgSchema("infra");

export const idempotencyKeys = infra.table(
  "idempotency_keys",
  {
    workspaceId: uuid("workspace_id").notNull(),
    eventId: uuid("event_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.eventId] })],
);
