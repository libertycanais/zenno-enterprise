import type { MessageEnvelope, AcceptanceOutcome } from "@zenno/types";

/**
 * The idempotency acceptance contract — the single canonical interface for
 * "has this event already been accepted for this tenant?". The concrete
 * PostgreSQL-backed implementation lives in @zenno/database; the queue consumer
 * (apps/workers) depends only on this interface, never on the implementation.
 */
export interface IdempotencyAcceptor {
  accept(envelope: MessageEnvelope): Promise<AcceptanceOutcome>;
}
