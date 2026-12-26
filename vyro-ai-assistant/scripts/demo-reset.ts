/**
 * Puts the demo back to its starting state (spec section 13): run it before every rehearsal.
 *
 *   pnpm demo:reset
 *
 * What it does:
 *   1. Odoo: removes orders, carts and coupons from earlier runs, restores stock, offers, customers and the two open carts.
 *   2. Assistant database: removes conversations, customers, orders, instructions, corrections and statistics,
 *      then loads the default zones, answers, automations and the two dashboard users again.
 *   3. Removes photos and voice notes customers sent.
 *
 * The WhatsApp session is kept, so the number stays connected. Restart the bot afterwards (it caches settings).
 */
import { existsSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { loadConfig } from "@vyro/core";
import { closeDb, resetAppDb, runMigrations } from "@vyro/db";
import { seedOdoo } from "./seed-odoo.js";

const cfg = loadConfig();
const started = Date.now();
console.log("[demo-reset] Odoo ...");
await seedOdoo({ quick: true });
console.log("[demo-reset] Assistant database ...");
await runMigrations(cfg.DATABASE_URL);
await resetAppDb(cfg);
const inbound = resolve(cfg.dataDir, "media", "inbound");
if (existsSync(inbound)) rmSync(inbound, { recursive: true, force: true });
await closeDb();
console.log(`[demo-reset] Done in ${Math.round((Date.now() - started) / 1000)} s. Restart the bot, then start the demo at step 1.`);
console.log(`[demo-reset] Dashboard login: ${cfg.ADMIN_EMAIL}. Test customer phone: see the Automations page.`);
process.exit(0);
