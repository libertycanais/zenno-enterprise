import { z } from "zod";

/**
 * Queue message envelope contract (Baseline Amendment A1 / ADR Z-011).
 * The envelope carries the trusted tenancy context; the event payload is data,
 * never a source of tenancy. Tenant-token *verification* and RLS re-entry are
 * implemented against the database in phase B.3 — this phase defines the
 * contract and validates its shape only.
 */
export const tenantRefSchema = z.object({
  organizationId: z.string().min(1),
  workspaceId: z.string().min(1),
  region: z.string().min(1),
  cellId: z.string().min(1),
});

export const principalSchema = z.object({
  principalId: z.string().min(1).nullable(),
  role: z.string().min(1),
  serviceId: z.string().min(1),
});

export const messageEnvelopeSchema = z.object({
  messageId: z.string().min(1),
  deliveryId: z.string().min(1),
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

export function parseEnvelope(input: unknown): EnvelopeParseResult {
  const result = messageEnvelopeSchema.safeParse(input);
  if (!result.success) {
    return { ok: false, error: result.error.message };
  }
  return { ok: true, envelope: result.data };
}
