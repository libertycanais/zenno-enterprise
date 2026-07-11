/**
 * Retry classification foundation. Cloudflare Queues provides native retry and
 * dead-letter routing (configured in wrangler.toml); this maps a failure to a
 * disposition. No custom workflow engine — durable orchestration is Cloudflare
 * Workflows (ADR Z-017), introduced only when a business flow requires it.
 */
export type FailureDisposition = "retry" | "dead-letter";

export class RetryableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RetryableError";
  }
}

export class PermanentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermanentError";
  }
}

export function classifyFailure(error: unknown): FailureDisposition {
  if (error instanceof PermanentError) return "dead-letter";
  if (error instanceof RetryableError) return "retry";
  // Unknown failures are retried; the queue's max_retries + dead_letter_queue
  // are the safety net for poison messages (Baseline Part IV — DLQ strategy).
  return "retry";
}
