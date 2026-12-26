import { loadConfig } from "@vyro/core";
import { closeDb, runMigrations, seedAppDb } from "./index.js";

const cfg = loadConfig();
await runMigrations(cfg.DATABASE_URL);
await seedAppDb(cfg);
console.log("App database seeded");
await closeDb();
