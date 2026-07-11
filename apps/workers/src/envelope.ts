import { z } from "zod";

/**
 * Queue message envelope contract (Baseline Amendment A1 / ADR Z-011).
 * The envelope carries the trusted tenancy context; the event payload is data,
 * never a source of tenancy. B.3 promotes this from contract-only to a verified
 * boundary (see verify.ts). Tenant-token cryptographic verification and RLS
 * re-entry are wired against the database in a later phase.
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

export type EnvelopeParseResult =
  { ok: true; envelope: MessageEnvelope } | { ok: false; error: string };

/** Shape-only parse. Prefer verifyEnvelope (verify.ts) for classified verification. */
export function parseEnvelope(input: unknown): EnvelopeParseResult {
  const result = messageEnvelopeSchema.safeParse(input);
  if (!result.success) {
    return { ok: false, error: result.error.message };
  }
  return { ok: true, envelope: result.data };
}
