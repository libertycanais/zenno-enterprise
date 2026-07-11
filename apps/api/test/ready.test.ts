import { describe, it, expect } from "vitest";
import { createApp } from "../src/app/create-app";

describe("GET /ready", () => {
  it("is ready with no dependencies and an empty checks list", async () => {
    const app = createApp();
    const res = await app.request("/ready", {}, {});
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; checks: unknown[] };
    expect(body.status).toBe("ready");
    expect(body.checks).toEqual([]);
  });

  it("reports degraded (503) when a readiness check fails", async () => {
    const app = createApp({ readinessChecks: [{ name: "example", check: () => false }] });
    const res = await app.request("/ready", {}, {});
    expect(res.status).toBe(503);
    const body = (await res.json()) as { status: string; checks: { name: string; ok: boolean }[] };
    expect(body.status).toBe("degraded");
    expect(body.checks).toEqual([{ name: "example", ok: false }]);
  });
});
