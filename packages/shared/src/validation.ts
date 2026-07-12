import { z } from "zod";

/**
 * Foundation-only demo schema (B.5) proving the RHF + Zod + @zenno/shared
 * wiring works end-to-end on the design-system preview page. NOT a business
 * or cross-runtime event contract — those are owned by @zenno/types (Z-011).
 */
export const demoSearchSchema = z.object({
  query: z.string().min(1, "Enter at least one character").max(100),
});

export type DemoSearchInput = z.infer<typeof demoSearchSchema>;
