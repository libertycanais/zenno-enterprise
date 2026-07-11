import { createApp } from "./app/create-app";
import type { Env } from "./config/env";

const app = createApp();

/** Cloudflare Workers fetch entry point. */
export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Response | Promise<Response> {
    return app.fetch(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
