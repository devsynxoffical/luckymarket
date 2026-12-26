/** Programmatic entry for scripts, the eval runner and tests: builds the app without starting a server. */
import { loadConfig, type Config } from "@vyro/core";
import { getDb } from "@vyro/db";
import { OdooClient } from "@vyro/odoo";
import type { App } from "./context.js";
import { createLogger } from "./logger.js";

export function buildApp(overrides: Partial<{ cfg: Config; instant: boolean }> = {}): App {
  const cfg = overrides.cfg ?? loadConfig();
  const instant = overrides.instant ?? false;
  return {
    cfg,
    db: getDb(cfg.DATABASE_URL),
    odoo: new OdooClient({ url: cfg.ODOO_URL, db: cfg.ODOO_DB, user: cfg.ODOO_USER, apiKey: cfg.ODOO_API_KEY }),
    log: createLogger(cfg),
    io: null,
    channels: new Map(),
    runtime: instant ? { debounceMs: 0, typingDelay: [0, 0], automationGapMs: [0, 0] } : { debounceMs: 2500, typingDelay: [800, 2000], automationGapMs: [20_000, 40_000] },
    draftInstructions: new Map(),
  };
}

export type { App } from "./context.js";
export type { ChannelAdapter, InboundMessage, OutboundPayload } from "./channels/types.js";
export { handleInbound, whenIdle } from "./pipeline/inbound.js";
export { sendReplies, splitText } from "./pipeline/outbound.js";
export { Debouncer } from "./pipeline/debounce.js";
export { syncCatalog, allProducts, searchProducts } from "./services/catalog.js";
export { clearSettingsCache, getDeliverySettings } from "./services/settings.js";
export { matchZone, checkDelivery, listZones } from "./services/delivery.js";
export { describeProgram, listOffers, freeDeliveryThreshold, invalidateOffers } from "./services/offers.js";
export { getBackend } from "./agent/agent.js";
export { analyse, isOptOut } from "./agent/local/nlu.js";
export { runBirthdayJob, runAbandonedCartJob, runAutomationTest } from "./services/automations.js";
export { checkOrderPayments } from "./services/payments.js";
export { createTestSession, testSessions } from "./channels/webchat.js";
