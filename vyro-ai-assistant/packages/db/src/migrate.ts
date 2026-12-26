import { loadConfig } from "@vyro/core";
import { closeDb, runMigrations } from "./index.js";

const cfg = loadConfig();
await runMigrations(cfg.DATABASE_URL);
console.log("Migrations applied");
await closeDb();
