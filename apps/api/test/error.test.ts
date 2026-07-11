import { describe, it, expect } from "vitest";
import { createApp } from "../src/app/create-app";
import { AppError } from "../src/config/errors";

describe("error boundary", () => {
  it("does not leak internal error details", async () => {
    const app = createApp();
    app.get("/boom", () => {
      throw new Error("internal secret detail");
    });
    const res = await app.request("/boom", {}, {});
    expect(res.status).toBe(500);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.error).toBe("Internal Server Error");
    expect(body).not.toHaveProperty("stack");
    expect(res.headers.get("x-request-id")).toBeTruthy();
  });

  it("exposes AppError messages that opt in", async () => {
    const app = createApp();
    app.get("/teapot", () => {
      throw new AppError("i am a teapot", 418, true);
    });
    const res = await app.request("/teapot", {}, {});
    expect(res.status).toBe(418);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("i am a teapot");
  });
});
