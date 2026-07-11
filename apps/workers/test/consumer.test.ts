import { describe, it, expect, vi } from "vitest";
import { processBatch, type QueueMessageLike } from "../src/consumer";
import { validEnvelope } from "./fixtures";

function message(body: unknown, id = "m1"): QueueMessageLike<unknown> {
  return { id, body, ack: vi.fn(), retry: vi.fn() };
}

const env = { ENVIRONMENT: "development", SERVICE_NAME: "zenno-workers", LOG_LEVEL: "error" };

describe("queue consumer foundation", () => {
  it("acknowledges a valid message", async () => {
    const msg = message(validEnvelope);
    await processBatch({ messages: [msg] }, env);
    expect(msg.ack).toHaveBeenCalledTimes(1);
    expect(msg.retry).not.toHaveBeenCalled();
  });

  it("acknowledges (drops) an invalid envelope instead of retrying a poison message", async () => {
    const msg = message({ not: "an envelope" });
    await processBatch({ messages: [msg] }, env);
    expect(msg.ack).toHaveBeenCalledTimes(1);
    expect(msg.retry).not.toHaveBeenCalled();
  });
});
