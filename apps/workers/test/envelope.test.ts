import { describe, it, expect } from "vitest";
import { parseEnvelope } from "../src/envelope";
import { validEnvelope } from "./fixtures";

describe("message envelope contract", () => {
  it("accepts a well-formed envelope", () => {
    const result = parseEnvelope(validEnvelope);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.envelope.tenantRef.workspaceId).toBe(validEnvelope.tenantRef.workspaceId);
    }
  });

  it("rejects an envelope missing tenancy", () => {
    const { tenantRef: _tenantRef, ...withoutTenant } = validEnvelope;
    const result = parseEnvelope(withoutTenant);
    expect(result.ok).toBe(false);
  });

  it("rejects a non-object body", () => {
    expect(parseEnvelope("not-json").ok).toBe(false);
    expect(parseEnvelope(null).ok).toBe(false);
  });
});
