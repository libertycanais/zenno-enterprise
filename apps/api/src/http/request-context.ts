import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../app/types";
import { loadConfig } from "../config/env";
import { createLogger, type Severity } from "../observability/logger";

/**
 * Establishes per-request context: validated config, request/correlation IDs,
 * and a scoped structured logger. Correlation IDs propagate across boundaries
 * (Baseline Part III — Event architecture).
 */
export function requestContext(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const config = loadConfig(c.env);
    const incomingRequestId = c.req.header("x-request-id");
    const requestId = incomingRequestId ?? crypto.randomUUID();
    const correlationId = c.req.header("x-correlation-id") ?? requestId;
    const log = createLogger(
      {
        service: config.SERVICE_NAME,
        environment: config.ENVIRONMENT,
        requestId,
        correlationId,
      },
      config.LOG_LEVEL as Severity,
    );

    c.set("config", config);
    c.set("requestId", requestId);
    c.set("correlationId", correlationId);
    c.set("log", log);

    await next();

    c.header("x-request-id", requestId);
    c.header("x-correlation-id", correlationId);
  };
}
