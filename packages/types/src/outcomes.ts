/** Infrastructure acceptance outcome for an event (idempotency). */
export type AcceptanceOutcome = "accepted" | "duplicate";

/** Classified envelope verification failure codes (safe to expose). */
export type EnvelopeErrorCode =
  | "malformed"
  | "unsupported_schema_version"
  | "missing_tenant_identity"
  | "invalid_identifier"
  | "invalid_timestamp";

/** Origin of a tenant-scoped operation. */
export type TenantSource = "http" | "queue" | "system";
