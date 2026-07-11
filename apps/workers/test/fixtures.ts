import type { MessageEnvelope } from "../src/envelope";

export const validEnvelope: MessageEnvelope = {
  messageId: "msg-1",
  deliveryId: "del-1",
  producedAt: "2026-07-11T00:00:00.000Z",
  expiresAt: "2026-07-11T00:05:00.000Z",
  nonce: "nonce-1",
  correlationId: "corr-1",
  causationId: null,
  tenantRef: { organizationId: "org-1", workspaceId: "ws-1", region: "br", cellId: "cell-0" },
  principal: { principalId: null, role: "system", serviceId: "svc-1" },
  tenantToken: "signed.token.value",
  event: { name: "SomethingHappened", version: 1, payload: { a: 1 } },
};
