import { describe, it, expect } from "vitest";
import { verifyEnvelope } from "../src/verify";
import { validEnvelope } from "./fixtures";

describe("envelope verification", () => {
  it("accepts a valid envelope", () => {
    const result = verifyEnvelope(validEnvelope);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.envelope.eventId).toBe(validEnvelope.eventId);
  });

  it("classifies a non-object as malformed", () => {
    const result = verifyEnvelope("nope");
    expect(result).toMatchObject({ ok: false, code: "malformed" });
  });

  it("classifies an unsupported schema version", () => {
    const result = verifyEnvelope({ ...validEnvelope, schemaVersion: 999 });
    expect(result).toMatchObject({ ok: false, code: "unsupported_schema_version" });
  });

  it("classifies a missing tenant identity", () => {
    const { workspaceId: _workspaceId, ...tenantRef } = validEnvelope.tenantRef;
    const result = verifyEnvelope({ ...validEnvelope, tenantRef });
    expect(result).toMatchObject({ ok: false, code: "missing_tenant_identity" });
  });

  it("classifies an invalid identifier", () => {
    const result = verifyEnvelope({ ...validEnvelope, eventId: "not-a-uuid" });
    expect(result).toMatchObject({ ok: false, code: "invalid_identifier" });
  });

  it("classifies an invalid timestamp", () => {
    const result = verifyEnvelope({ ...validEnvelope, occurredAt: "not-a-date" });
    expect(result).toMatchObject({ ok: false, code: "invalid_timestamp" });
  });

  it("never exposes internal detail in the error message", () => {
    const result = verifyEnvelope({ ...validEnvelope, eventId: "not-a-uuid" });
    if (!result.ok) expect(result.message).toBe("Envelope has an invalid identifier");
  });
});
