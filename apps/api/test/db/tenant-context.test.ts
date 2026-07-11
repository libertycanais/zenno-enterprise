import { describe, it, expect } from "vitest";
import { validateTenantContext, TenantContextError } from "../../src/db/tenant-context";

const valid = {
  workspaceId: "00000000-0000-0000-0000-00000000000a",
  requestId: "req-1",
  source: "http" as const,
};

describe("tenant context validation", () => {
  it("accepts a valid context", () => {
    expect(validateTenantContext(valid)).toEqual(valid);
  });

  it("rejects an empty workspaceId (no default tenant)", () => {
    expect(() => validateTenantContext({ ...valid, workspaceId: "" })).toThrow(TenantContextError);
    expect(() => validateTenantContext({ ...valid, workspaceId: "   " })).toThrow(
      TenantContextError,
    );
  });

  it("rejects a malformed workspaceId", () => {
    expect(() => validateTenantContext({ ...valid, workspaceId: "not-a-uuid" })).toThrow(
      TenantContextError,
    );
  });

  it("rejects a missing requestId", () => {
    expect(() => validateTenantContext({ ...valid, requestId: "" })).toThrow(TenantContextError);
  });
});
