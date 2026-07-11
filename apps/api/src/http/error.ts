import type { Context } from "hono";
import type { AppEnv } from "../app/types";
import { AppError } from "../config/errors";

/**
 * Centralized error boundary. Internal error details (message, stack) are
 * logged server-side but never serialized to the client unless an AppError
 * explicitly opts in via `expose`.
 */
export function onError(err: Error, c: Context<AppEnv>): Response {
  const log = c.get("log");
  const requestId = c.get("requestId");
  const isAppError = err instanceof AppError;
  const status = isAppError ? err.statusCode : 500;
  const clientMessage = isAppError && err.expose ? err.message : "Internal Server Error";

  log?.error("request_error", {
    name: err.name,
    message: err.message,
    stack: err.stack,
    status,
  });

  return new Response(JSON.stringify({ error: clientMessage, requestId: requestId ?? null }), {
    status,
    headers: {
      "content-type": "application/json",
      "x-request-id": requestId ?? "",
    },
  });
}
