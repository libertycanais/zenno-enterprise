import { pgSchema, uuid, timestamp, primaryKey } from "drizzle-orm/pg-core";

/**
 * Infrastructure schema (not a product domain). The only table is the
 * idempotency ledger — tenant-aware event idempotency enforced by the database
 * (concurrency authority), reused by every future consumer.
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
