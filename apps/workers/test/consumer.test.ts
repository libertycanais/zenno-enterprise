import { describe, it, expect, vi } from "vitest";
import { processBatch, type QueueMessageLike } from "../src/consumer";
import type { IdempotencyAcceptor } from "@zenno/providers";
import { RetryableError } from "../src/retry";
import { validEnvelope } from "@zenno/testing";

function message(body: unknown, id = "m1"): QueueMessageLike<unknown> {
  return { id, body, ack: vi.fn(), retry: vi.fn() };
}

const env = { ENVIRONMENT: "development", SERVICE_NAME: "zenno-workers", LOG_LEVEL: "error" };
const acceptor = (outcome: "accepted" | "duplicate"): IdempotencyAcceptor => ({
  accept: vi.fn().mockResolvedValue(outcome),
});

describe("queue consumer boundary", () => {
  it("accepts a valid new envelope and invokes the acceptance seam", async () => {
    const msg = message(validEnvelope);
    const onAccepted = vi.fn();
    await processBatch({ messages: [msg] }, env, { acceptor: acceptor("accepted"), onAccepted });
    expect(msg.ack).toHaveBeenCalledTimes(1);
    expect(msg.retry).not.toHaveBeenCalled();
    expect(onAccepted).toHaveBeenCalledTimes(1);
  });

  it("acknowledges a duplicate safely without invoking the acceptance seam", async () => {
    const msg = message(validEnvelope);
    const onAccepted = vi.fn();
    await processBatch({ messages: [msg] }, env, { acceptor: acceptor("duplicate"), onAccepted });
    expect(msg.ack).toHaveBeenCalledTimes(1);
    expect(msg.retry).not.toHaveBeenCalled();
    expect(onAccepted).not.toHaveBeenCalled();
  });

  it("classifies a malformed envelope as poison (ack, no acceptor call)", async () => {
    const acc = acceptor("accepted");
    const msg = message({ not: "an envelope" });
    await processBatch({ messages: [msg] }, env, { acceptor: acc });
    expect(msg.ack).toHaveBeenCalledTimes(1);
    expect(msg.retry).not.toHaveBeenCalled();
    expect(acc.accept).not.toHaveBeenCalled();
  });

  it("classifies an unsupported schema version as poison", async () => {
    const acc = acceptor("accepted");
    const msg = message({ ...validEnvelope, schemaVersion: 999 });
    await processBatch({ messages: [msg] }, env, { acceptor: acc });
    expect(msg.ack).toHaveBeenCalledTimes(1);
    expect(acc.accept).not.toHaveBeenCalled();
  });

  it("retries on a transient persistence failure (preserves retry semantics)", async () => {
    const failing: IdempotencyAcceptor = {
      accept: vi.fn().mockRejectedValue(new RetryableError("database unavailable")),
    };
    const msg = message(validEnvelope);
    await processBatch({ messages: [msg] }, env, { acceptor: failing });
    expect(msg.retry).toHaveBeenCalledTimes(1);
    expect(msg.ack).not.toHaveBeenCalled();
  });
});
