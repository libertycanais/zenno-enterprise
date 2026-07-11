import { describe, it, expect } from "vitest";
import { loadConfig } from "../src/config/env";
import { ConfigError } from "../src/config/errors";

describe("runtime configuration", () => {
  it("applies safe defaults for an empty environment", () => {
    const config = loadConfig({});
    expect(config.ENVIRONMENT).toBe("development");
    expect(config.SERVICE_NAME).toBe("zenno-api");
    expect(config.LOG_LEVEL).toBe("info");
  });

  it("fails fast on an invalid value", () => {
    expect(() => loadConfig({ LOG_LEVEL: "verbose" })).toThrow(ConfigError);
  });
});
