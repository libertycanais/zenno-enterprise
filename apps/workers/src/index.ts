import { processBatch } from "./consumer";
import type { Env } from "./config";

/** Cloudflare Workers queue-consumer entry point. */
export default {
  async queue(batch: MessageBatch<unknown>, env: Env, _ctx: ExecutionContext): Promise<void> {
    await processBatch(batch, env);
  },
} satisfies ExportedHandler<Env>;
