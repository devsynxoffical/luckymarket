import { eq } from "drizzle-orm";
import type { AppSettings, AutomationConfig, AutomationJob, Branding, Lang, StoreFacts } from "@vyro/core";
import { DEFAULT_AUTOMATIONS, DEFAULT_DELIVERY, DEFAULT_STORE_FACTS, SETTINGS_KEYS, defaultBranding, settings, type DeliverySettings } from "@vyro/db";
import type { App } from "../context.js";

const cache = new Map<string, { value: unknown; at: number }>();
const TTL_MS = 5000;

export async function getSetting<T>(app: App, key: string, fallback: T): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as T;
  const [row] = await app.db.select().from(settings).where(eq(settings.key, key));
  const value = (row?.valueJson as T) ?? fallback;
  cache.set(key, { value, at: Date.now() });
  return value;
}

export async function setSetting(app: App, key: string, value: unknown): Promise<void> {
  await app.db.insert(settings).values({ key, valueJson: value }).onConflictDoUpdate({ target: settings.key, set: { valueJson: value } });
  cache.set(key, { value, at: Date.now() });
}

export function clearSettingsCache(): void {
  cache.clear();
}

export const getBranding = (app: App) => getSetting<Branding>(app, SETTINGS_KEYS.branding, defaultBranding(app.cfg.STORE_NAME));
export const getStoreFacts = (app: App) => getSetting<StoreFacts>(app, SETTINGS_KEYS.storeFacts, DEFAULT_STORE_FACTS);
export const getDeliverySettings = (app: App) => getSetting<DeliverySettings>(app, SETTINGS_KEYS.delivery, DEFAULT_DELIVERY);
export const getLanguages = (app: App) => getSetting<Lang[]>(app, SETTINGS_KEYS.languages, ["en", "ar"]);

export async function getStaffAlertNumber(app: App): Promise<string> {
  return (await getSetting<string>(app, SETTINGS_KEYS.staffAlertNumber, "")) || app.cfg.STAFF_ALERT_NUMBER || "";
}

export async function getStoreName(app: App): Promise<string> {
  return (await getBranding(app)).storeName || app.cfg.STORE_NAME;
}

const automationKey = (job: AutomationJob) => (job === "birthday" ? SETTINGS_KEYS.automationBirthday : SETTINGS_KEYS.automationAbandonedCart);

export async function getAutomationConfig(app: App, job: AutomationJob): Promise<AutomationConfig> {
  const stored = await getSetting<Partial<AutomationConfig>>(app, automationKey(job), {});
  return { ...DEFAULT_AUTOMATIONS[job], ...stored, job };
}

export async function setAutomationConfig(app: App, job: AutomationJob, patch: Partial<AutomationConfig>): Promise<AutomationConfig> {
  const next = { ...(await getAutomationConfig(app, job)), ...patch, job };
  await setSetting(app, automationKey(job), next);
  return next;
}

export async function getAppSettings(app: App): Promise<AppSettings> {
  const { cfg } = app;
  return {
    branding: await getBranding(app),
    storeFacts: await getStoreFacts(app),
    staffAlertNumber: await getStaffAlertNumber(app),
    languages: await getLanguages(app),
    currency: cfg.CURRENCY,
    timezone: cfg.TIMEZONE,
    aiProvider: cfg.aiProvider,
    aiModel: cfg.aiProvider === "local" ? "built-in engine (no API key)" : cfg.AI_MODEL,
    voiceNotes: Boolean(cfg.GROQ_API_KEY),
    odooUrl: cfg.odooPublicUrl,
    webchatUrl: cfg.BOT_PUBLIC_URL,
  };
}
