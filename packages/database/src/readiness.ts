import { sql, type SQL } from "drizzle-orm";

export interface Pingable {
  execute(query: SQL): Promise<unknown>;
}

/**
 * Persistence readiness probe. Returns false (never throws) so a readiness
 * endpoint degrades gracefully. Wired into `/ready` when the DB is bound at the edge.
 */
export async function databasePing(db: Pingable): Promise<boolean> {
  try {
    await db.execute(sql`select 1`);
    return true;
  } catch {
    return false;
  }
}
