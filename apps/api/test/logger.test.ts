import { describe, it, expect } from "vitest";
import { redact } from "../src/observability/logger";

describe("log redaction", () => {
  it("redacts sensitive keys at any depth without touching safe fields", () => {
    const result = redact({
      password: "hunter2",
      count: 3,
      nested: { apiKey: "abc", authorization: "Bearer x", ok: true },
    });
    expect(result).toEqual({
      password: "[REDACTED]",
      count: 3,
      nested: { apiKey: "[REDACTED]", authorization: "[REDACTED]", ok: true },
    });
  });
});
