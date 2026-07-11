import type { IdempotencyAcceptor } from "@zenno/providers";
import type { MessageEnvelope, TenantSource } from "@zenno/types";
import type { TenantContext } from "@zenno/security";
import { recordEvent } from "./idempotency";
import type { TenantDb } from "./transaction";

const QUEUE_SOURCE: TenantSource = "queue";

/**
 * PostgreSQL-backed implementation of the @zenno/providers `IdempotencyAcceptor`
 * contract. It derives an explicit tenant context from the verified envelope and
 * records the event through the approved tenant transaction boundary
 * (`withTenantTransaction` → `set_tenant_context` → INSERT, RLS applied).
 */
export function createDatabaseIdempotencyAcceptor(db: TenantDb): IdempotencyAcceptor {
  return {
    accept(envelope: MessageEnvelope) {
      const context: TenantContext = {
        workspaceId: envelope.tenantRef.workspaceId,
        requestId: envelope.correlationId,
        source: QUEUE_SOURCE,
      };
      return recordEvent(db, context, envelope.eventId);
    },
  };
}
