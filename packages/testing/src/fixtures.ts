import type { MessageEnvelope } from "@zenno/types";

/** Canonical valid envelope fixture, shared across runtime test suites. */
export const validEnvelope: MessageEnvelope = {
  schemaVersion: 1,
  messageId: "msg-1",
  deliveryId: "del-1",
  eventId: "10000000-0000-0000-0000-000000000001",
  occurredAt: "2026-07-11T00:00:00.000Z",
  producedAt: "2026-07-11T00:00:00.500Z",
  expiresAt: "2026-07-11T00:05:00.000Z",
  nonce: "nonce-1",
  correlationId: "corr-1",
  causationId: null,
  tenantRef: {
    organizationId: "00000000-0000-0000-0000-0000000000a1",
    workspaceId: "00000000-0000-0000-0000-00000000000a",
    region: "br",
    cellId: "cell-0",
  },
  principal: { principalId: null, role: "system", serviceId: "svc-1" },
  tenantToken: "signed.token.value",
  event: { name: "SomethingHappened", version: 1, payload: { a: 1 } },
};
