import { describe, it, expect } from "vitest";
import { createApp } from "../src/app/create-app";

describe("GET /health", () => {
  it("reports runtime health with security headers and a request id", async () => {
    const app = createApp();
    const res = await app.request("/health", {}, {});
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; service: string; environment: string };
    expect(body.status).toBe("ok");
    expect(body.service).toBe("zenno-api");
    expect(body.environment).toBe("development");
    expect(res.headers.get("x-request-id")).toBeTruthy();
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
  });
});
