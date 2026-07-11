import { processBatch, type EventAcceptor } from "./consumer";
import type { Env } from "./config";

/**
 * B.3 foundation acceptor: always accepts. The database-backed idempotency
 * acceptor (apps/api `recordEvent`, keyed on workspace_id + event_id) is wired
 * in via the shared package in B.4, keeping this Worker free of DB driver deps.
 */
const foundationAcceptor: EventAcceptor = {
  accept: () => Promise.resolve("accepted"),
};

/** Cloudflare Workers queue-consumer entry point. */
export default {
  async queue(batch: MessageBatch<unknown>, env: Env, _ctx: ExecutionContext): Promise<void> {
    await processBatch(batch, env, { acceptor: foundationAcceptor });
  },
} satisfies ExportedHandler<Env>;
