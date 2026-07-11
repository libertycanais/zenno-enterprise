import { Hono } from "hono";
import type { AppEnv } from "./types";
import { requestContext } from "../http/request-context";
import { securityHeaders } from "../http/security-headers";
import { corsFoundation } from "../http/cors";
import { onError } from "../http/error";
import { evaluateReadiness, type ReadinessCheck } from "../observability/readiness";

export interface AppOptions {
  /** Readiness checks to evaluate at `/ready`. Empty by default (no fake deps). */
  readinessChecks?: readonly ReadinessCheck[];
}

/**
 * Hono application factory. Wires the runtime foundation only — security
 * headers, CORS foundation, per-request context, and the two infrastructure
 * endpoints. No business routes, no database, no auth.
 */
export function createApp(options: AppOptions = {}): Hono<AppEnv> {
  const readinessChecks = options.readinessChecks ?? [];
  const app = new Hono<AppEnv>();

  app.use("*", securityHeaders());
  app.use("*", corsFoundation());
  app.use("*", requestContext());

  app.get("/health", (c) => {
    const config = c.get("config");
    return c.json({
      status: "ok",
      service: config.SERVICE_NAME,
      environment: config.ENVIRONMENT,
      time: new Date().toISOString(),
    });
  });

  app.get("/ready", async (c) => {
    const result = await evaluateReadiness(readinessChecks);
    return c.json(
      {
        status: result.ready ? "ready" : "degraded",
        checks: result.checks,
      },
      result.ready ? 200 : 503,
    );
  });

  app.onError(onError);

  return app;
}
