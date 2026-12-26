import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";
import type { Config } from "@vyro/core";
import {
  DEFAULT_AUTOMATIONS,
  DEFAULT_DELIVERY,
  DEFAULT_FAQ,
  DEFAULT_STORE_FACTS,
  DEFAULT_SYNONYMS,
  DEFAULT_ZONES,
  SETTINGS_KEYS,
  defaultBranding,
} from "./defaults.js";
import { getDb } from "./index.js";
import { deliveryZones, faq, settings, synonyms, users } from "./schema.js";

/** Creates default users, settings, zones, synonyms and FAQ. Never overwrites existing rows. */
export async function seedAppDb(cfg: Config): Promise<void> {
  const db = getDb(cfg.DATABASE_URL);

  const seedUsers = [
    { email: cfg.ADMIN_EMAIL, password: cfg.ADMIN_PASSWORD, role: "admin" as const, name: "Store Admin" },
    { email: cfg.AGENT_EMAIL, password: cfg.AGENT_PASSWORD, role: "agent" as const, name: "Sales Agent" },
  ];
  for (const u of seedUsers) {
    await db
      .insert(users)
      .values({ email: u.email.toLowerCase(), passwordHash: await bcrypt.hash(u.password, 10), role: u.role, name: u.name })
      .onConflictDoNothing({ target: users.email });
  }

  const defaults: Record<string, unknown> = {
    [SETTINGS_KEYS.branding]: defaultBranding(cfg.STORE_NAME),
    [SETTINGS_KEYS.storeFacts]: DEFAULT_STORE_FACTS,
    [SETTINGS_KEYS.staffAlertNumber]: cfg.STAFF_ALERT_NUMBER ?? "",
    [SETTINGS_KEYS.languages]: ["en", "ar"],
    [SETTINGS_KEYS.delivery]: DEFAULT_DELIVERY,
    [SETTINGS_KEYS.automationBirthday]: { ...DEFAULT_AUTOMATIONS.birthday, dailyLimit: cfg.AUTOMATION_DAILY_LIMIT },
    [SETTINGS_KEYS.automationAbandonedCart]: { ...DEFAULT_AUTOMATIONS.abandoned_cart, dailyLimit: cfg.AUTOMATION_DAILY_LIMIT },
  };
  for (const [key, valueJson] of Object.entries(defaults)) {
    await db.insert(settings).values({ key, valueJson }).onConflictDoNothing({ target: settings.key });
  }

  const [{ count: zoneCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(deliveryZones);
  if (zoneCount === 0) await db.insert(deliveryZones).values(DEFAULT_ZONES);

  const [{ count: synCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(synonyms);
  if (synCount === 0) await db.insert(synonyms).values(DEFAULT_SYNONYMS.map((terms) => ({ terms })));

  const [{ count: faqCount }] = await db.select({ count: sql<number>`count(*)::int` }).from(faq);
  if (faqCount === 0) await db.insert(faq).values(DEFAULT_FAQ.map((f) => ({ ...f, source: "manual" as const })));
}

/** Wipes all demo activity and restores the defaults. Users are kept. */
export async function resetAppDb(cfg: Config): Promise<void> {
  const db = getDb(cfg.DATABASE_URL);
  await db.execute(sql`
    TRUNCATE TABLE tool_calls, messages, handovers, obstacles, events, automation_runs, bot_orders,
      conversations, customers, instructions, faq, synonyms, delivery_zones, settings, catalog_cache,
      audit_log, daily_stats RESTART IDENTITY CASCADE
  `);
  await seedAppDb(cfg);
}
