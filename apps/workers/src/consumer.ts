import { loadConfig, type Env } from "./config";
import { createLogger, type Logger } from "@zenno/shared";
import type { MessageEnvelope } from "@zenno/types";
import type { IdempotencyAcceptor } from "@zenno/providers";
import { verifyEnvelope } from "./verify";
import { classifyFailure } from "./retry";

/**
 * Minimal structural view of a Cloudflare queue message/batch so the consumer
 * is unit-testable without the Workers runtime.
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

export interface ConsumerDeps {
  /** DB-backed in production (@zenno/database); the consumer depends only on the interface. */
  acceptor: IdempotencyAcceptor;
  logger?: Logger;
  /** Infrastructure acceptance seam for accepted (non-duplicate) events (B.4/B.5). */
  onAccepted?: (envelope: MessageEnvelope) => Promise<void> | void;
}

/**
 * Queue message → envelope verification → tenant identity (in the verified
 * envelope) → idempotency boundary → infrastructure acceptance result.
 * No business handler, no domain dispatch.
 */
export async function processBatch(
  batch: QueueBatchLike<unknown>,
  env: Env,
  deps: ConsumerDeps,
): Promise<void> {
  const config = loadConfig(env);
  const logger =
    deps.logger ??
    createLogger(
      { service: config.SERVICE_NAME, environment: config.ENVIRONMENT },
      config.LOG_LEVEL,
    );

  for (const message of batch.messages) {
    const startedAt = Date.now();
    const verified = verifyEnvelope(message.body);

    if (!verified.ok) {
      // Malformed/unsupported/invalid = permanent (poison). Logged (never
      // silently swallowed); acked so it does not retry (B.3 classification).
      logger.error("envelope_rejected", {
        messageId: message.id,
        code: verified.code,
        latencyMs: Date.now() - startedAt,
      });
      message.ack();
      continue;
    }

    const envelope = verified.envelope;
    try {
      const outcome = await deps.acceptor.accept(envelope);
      if (outcome === "accepted" && deps.onAccepted) {
        await deps.onAccepted(envelope);
      }
      logger.info("event_processed", {
        workspaceId: envelope.tenantRef.workspaceId,
        eventId: envelope.eventId,
        schemaVersion: envelope.schemaVersion,
        correlationId: envelope.correlationId,
        outcome,
        latencyMs: Date.now() - startedAt,
      });
      message.ack();
    } catch (error) {
      // Transient infrastructure (e.g. database) failure → preserve retry/DLQ semantics.
      const disposition = classifyFailure(error);
      logger.error("event_failed", {
        eventId: envelope.eventId,
        workspaceId: envelope.tenantRef.workspaceId,
        disposition,
        latencyMs: Date.now() - startedAt,
      });
      if (disposition === "retry") {
        message.retry();
      } else {
        message.ack();
      }
    }
  }
}
