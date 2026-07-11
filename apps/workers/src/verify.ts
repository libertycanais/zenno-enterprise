import { messageEnvelopeSchema, SUPPORTED_SCHEMA_VERSION, type MessageEnvelope } from "./envelope";

/** Explicit, client/queue-safe error classification for envelope verification. */
export type EnvelopeErrorCode =
  | "malformed"
  | "unsupported_schema_version"
  | "missing_tenant_identity"
  | "invalid_identifier"
  | "invalid_timestamp";

export type VerifyResult =
  { ok: true; envelope: MessageEnvelope } | { ok: false; code: EnvelopeErrorCode; message: string };

/** Safe, generic messages — never expose internal details, stack traces, or secrets. */
const SAFE_MESSAGES: Record<EnvelopeErrorCode, string> = {
  malformed: "Envelope is malformed",
  unsupported_schema_version: "Unsupported envelope schema version",
  missing_tenant_identity: "Envelope is missing tenant identity",
  invalid_identifier: "Envelope has an invalid identifier",
  invalid_timestamp: "Envelope has an invalid timestamp",
};

function fail(code: EnvelopeErrorCode): VerifyResult {
  return { ok: false, code, message: SAFE_MESSAGES[code] };
}

/**
 * Verifies the envelope shape and classifies failures. Does NOT inspect
 * product-specific payload semantics and performs no business routing.
 */
export function verifyEnvelope(input: unknown): VerifyResult {
  if (typeof input !== "object" || input === null) return fail("malformed");
  const record = input as Record<string, unknown>;

  if (typeof record.schemaVersion !== "number") return fail("malformed");
  if (record.schemaVersion !== SUPPORTED_SCHEMA_VERSION) return fail("unsupported_schema_version");

  const parsed = messageEnvelopeSchema.safeParse(input);
  if (!parsed.success) {
    const path = parsed.error.issues[0]?.path ?? [];
    const top = String(path[0] ?? "");
    if (top === "tenantRef") return fail("missing_tenant_identity");
    if (top === "eventId") return fail("invalid_identifier");
    if (["occurredAt", "receivedAt", "producedAt", "expiresAt"].includes(top)) {
      return fail("invalid_timestamp");
    }
    return fail("malformed");
  }
  return { ok: true, envelope: parsed.data };
}
