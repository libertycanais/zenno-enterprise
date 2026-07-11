import { describe, it, expect } from "vitest";
import { classifyFailure, PermanentError, RetryableError } from "../src/retry";

describe("retry classification", () => {
  it("dead-letters permanent errors", () => {
    expect(classifyFailure(new PermanentError("bad"))).toBe("dead-letter");
  });

  it("retries retryable errors", () => {
    expect(classifyFailure(new RetryableError("transient"))).toBe("retry");
  });

  it("retries unknown errors (at-least-once safety net)", () => {
    expect(classifyFailure(new Error("who knows"))).toBe("retry");
  });
});
