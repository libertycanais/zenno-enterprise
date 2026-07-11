import { z } from "zod";

/**
 * Canonical cross-runtime event-envelope contract (Baseline A1 / ADR-Z011).
 * This is the SINGLE authority for the envelope shape and the schema version.
 * Runtime verification (error classification) is implementation-specific and
 * lives close to the queue runtime (apps/workers), importing this contract.
 */
export const SUPPORTED_SCHEMA_VERSION = 1;

export const tenantRefSchema = z.object({
  organizationId: z.string().uuid(),
  workspaceId: z.string().uuid(),
  region: z.string().min(1),
  cellId: z.string().min(1),
});

export const principalSchema = z.object({
  principalId: z.string().min(1).nullable(),
  role: z.string().min(1),
  serviceId: z.string().min(1),
});

export const messageEnvelopeSchema = z.object({
  schemaVersion: z.number().int().positive(),
  messageId: z.string().min(1),
  deliveryId: z.string().min(1),
  eventId: z.string().uuid(),
  occurredAt: z.string().datetime(),
  receivedAt: z.string().datetime().optional(),
  producedAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  nonce: z.string().min(1),
  correlationId: z.string().min(1),
  causationId: z.string().min(1).nullable(),
  tenantRef: tenantRefSchema,
  principal: principalSchema,
  tenantToken: z.string().min(1),
  event: z.object({
    name: z.string().min(1),
    version: z.number().int().positive(),
    payload: z.unknown(),
  }),
});

export type MessageEnvelope = z.infer<typeof messageEnvelopeSchema>;
