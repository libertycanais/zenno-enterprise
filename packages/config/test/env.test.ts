import { describe, it, expect } from "vitest";
import { z } from "zod";
import { parseEnv, ConfigError } from "../src/env";

const schema = z.object({ URL: z.string().url() });

describe("parseEnv", () => {
  it("returns parsed values on success", () => {
    expect(parseEnv(schema, { URL: "https://example.com" })).toEqual({
      URL: "https://example.com",
    });
  });

  it("fails fast on invalid input", () => {
    expect(() => parseEnv(schema, {})).toThrow(ConfigError);
  });

  it("never leaks the offending value in the error", () => {
    try {
      parseEnv(schema, { URL: "not-a-url-topsecretvalue" }, "database configuration");
      throw new Error("expected to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      expect((error as Error).message).not.toContain("topsecretvalue");
      expect((error as Error).message).toContain("database configuration");
    }
  });
});
