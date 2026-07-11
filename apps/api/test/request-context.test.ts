import { describe, it, expect } from "vitest";
import { createApp } from "../src/app/create-app";

describe("request context", () => {
  it("echoes an incoming correlation id", async () => {
    const app = createApp();
    const res = await app.request("/health", { headers: { "x-correlation-id": "corr-123" } }, {});
    expect(res.headers.get("x-correlation-id")).toBe("corr-123");
  });

  it("generates a request id when none is provided", async () => {
    const app = createApp();
    const res = await app.request("/health", {}, {});
    const requestId = res.headers.get("x-request-id");
    expect(requestId).toBeTruthy();
    expect(requestId?.length ?? 0).toBeGreaterThan(0);
  });
});
