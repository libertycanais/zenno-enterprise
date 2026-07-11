import { sql, type SQL } from "drizzle-orm";

export interface Pingable {
  execute(query: SQL): Promise<unknown>;
}

/**
 * Persistence readiness probe. Returns false (never throws) so a readiness
 * endpoint degrades gracefully rather than erroring. Wired into `/ready` in the
 * phase that binds the database at the edge.
 */
export async function databasePing(db: Pingable): Promise<boolean> {
  try {
    await db.execute(sql`select 1`);
    return true;
  } catch {
    return false;
  }
}
