import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";

export * as schema from "./schema.js";
export * from "./schema.js";
export * from "./defaults.js";
export { runMigrations } from "./migrate-lib.js";
export { seedAppDb, resetAppDb } from "./seed-lib.js";

export type Db = NodePgDatabase<typeof schema>;

let pool: pg.Pool | undefined;
let db: Db | undefined;

export function getPool(databaseUrl: string): pg.Pool {
  if (!pool) pool = new pg.Pool({ connectionString: databaseUrl, max: 10 });
  return pool;
}

export function getDb(databaseUrl: string): Db {
  if (!db) db = drizzle(getPool(databaseUrl), { schema });
  return db;
}

export async function closeDb(): Promise<void> {
  if (pool) await pool.end();
  pool = undefined;
  db = undefined;
}
