import { processBatch } from "./consumer";
import { loadConfig, type Env } from "./config";
import { createLogger } from "@zenno/shared";
import {
  loadDatabaseConfig,
  createDatabase,
  createDatabaseIdempotencyAcceptor,
} from "@zenno/database";

/**
 * Cloudflare Workers queue-consumer entry point. Real DB-backed idempotency:
 * a short-lived database connection is created per batch (no persistent
 * process-local pool — Workers are ephemeral) and closed after processing. The
 * DB-backed acceptor from @zenno/database enforces `(workspace_id, event_id)`
 * uniqueness through the tenant transaction boundary (RLS applied).
 */
export default {
  async queue(batch: MessageBatch<unknown>, env: Env, _ctx: ExecutionContext): Promise<void> {
    const config = loadConfig(env);
    const dbConfig = loadDatabaseConfig(env);
    const handle = createDatabase(dbConfig);
    const logger = createLogger(
      { service: config.SERVICE_NAME, environment: config.ENVIRONMENT },
      config.LOG_LEVEL,
    );
    try {
      const acceptor = createDatabaseIdempotencyAcceptor(handle.db);
      await processBatch(batch, env, { acceptor, logger });
    } finally {
      await handle.close();
    }
  },
} satisfies ExportedHandler<Env>;
