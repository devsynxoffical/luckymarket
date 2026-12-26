import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { getDb } from "./index.js";

/** Applies pending SQL migrations. Safe to call at every start. */
export async function runMigrations(databaseUrl: string): Promise<void> {
  const here = dirname(fileURLToPath(import.meta.url));
  await migrate(getDb(databaseUrl), { migrationsFolder: resolve(here, "../migrations") });
}
