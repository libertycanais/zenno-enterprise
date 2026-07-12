import { describe, it, expect } from "vitest";
import { demoSearchSchema } from "../src/validation";

describe("demoSearchSchema", () => {
  it("accepts a non-empty query", () => {
    expect(demoSearchSchema.safeParse({ query: "button" }).success).toBe(true);
  });

  it("rejects an empty query", () => {
    expect(demoSearchSchema.safeParse({ query: "" }).success).toBe(false);
  });
});
