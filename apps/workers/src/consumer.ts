import { loadConfig, type Env } from "./config";
import { createLogger, type Logger } from "./logger";
import { parseEnvelope, type MessageEnvelope } from "./envelope";
import { classifyFailure } from "./retry";

/**
 * Minimal structural view of a Cloudflare queue message/batch, so the consumer
 * is unit-testable without the Workers runtime. Real `Message`/`MessageBatch`
 * satisfy these shapes structurally.
 */
export interface QueueMessageLike<T> {
  readonly id: string;
  readonly body: T;
  ack(): void;
  retry(): void;
}

export interface QueueBatchLike<T> {
  readonly messages: readonly QueueMessageLike<T>[];
}

function handleEnvelope(envelope: MessageEnvelope, logger: Logger): void {
  // B.2 foundation: correlate and acknowledge receipt. Business consumers are
  // introduced in their own authorized phases; nothing is processed here.
  logger.info("message_received", {
    messageId: envelope.messageId,
    correlationId: envelope.correlationId,
    eventName: envelope.event.name,
    eventVersion: envelope.event.version,
  });
}

export async function processBatch(
  batch: QueueBatchLike<unknown>,
  env: Env,
  injectedLogger?: Logger,
): Promise<void> {
  const config = loadConfig(env);
  const logger =
    injectedLogger ??
    createLogger(
      { service: config.SERVICE_NAME, environment: config.ENVIRONMENT },
      config.LOG_LEVEL,
    );

  for (const message of batch.messages) {
    const parsed = parseEnvelope(message.body);
    if (!parsed.ok) {
      // Invalid envelope is a permanent (poison) failure — do not retry.
      logger.error("invalid_envelope", { messageId: message.id, error: parsed.error });
      message.ack();
      continue;
    }

    try {
      handleEnvelope(parsed.envelope, logger);
      message.ack();
    } catch (error) {
      const disposition = classifyFailure(error);
      logger.error("message_failed", {
        messageId: parsed.envelope.messageId,
        correlationId: parsed.envelope.correlationId,
        disposition,
      });
      if (disposition === "retry") {
        message.retry();
      } else {
        message.ack();
      }
    }
  }
}
