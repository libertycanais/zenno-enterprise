import { cors } from "hono/cors";
import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../app/types";

/**
 * CORS foundation. The admin/health surface denies cross-origin by default.
 * The permissive public-ingestion policy (arbitrary customer origins, with
 * real authorization in-handler — Baseline §8) is introduced with the
 * ingestion endpoints in a later phase, not here.
 */
export function corsFoundation(): MiddlewareHandler<AppEnv> {
  return cors({
    origin: () => null,
    credentials: false,
  });
}
