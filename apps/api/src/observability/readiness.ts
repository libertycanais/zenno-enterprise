/**
 * Readiness architecture. Checks are passed in explicitly (no global registry,
 * no singleton state). In B.2 there are no dependencies yet, so the default set
 * is empty — `/ready` reports ready with an empty checks list rather than
 * inventing fake dependency probes.
 */
export interface ReadinessCheck {
  name: string;
  check: () => Promise<boolean> | boolean;
}

export interface ReadinessResult {
  name: string;
  ok: boolean;
}

export async function evaluateReadiness(
  checks: readonly ReadinessCheck[],
): Promise<{ ready: boolean; checks: ReadinessResult[] }> {
  const results: ReadinessResult[] = [];
  for (const entry of checks) {
    let ok = false;
    try {
      ok = await entry.check();
    } catch {
      ok = false;
    }
    results.push({ name: entry.name, ok });
  }
  return { ready: results.every((result) => result.ok), checks: results };
}
