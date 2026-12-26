/**
 * Automated messages (spec sections 8 and 10): birthday greeting with a real Odoo coupon and abandoned cart reminder.
 * Safety rules: opt-in only, customers who messaged before, a random gap between sends, a daily limit, personalised text.
 */
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { DateTime } from "luxon";
import { normalizePhone, phoneToJid, type AutomationConfig, type AutomationJob, type AutomationRun, type AutomationRunResult, type Lang } from "@vyro/core";
import { automationRuns, conversations, customers, messages } from "@vyro/db";
import { findPartnerByPhone, getPartner, partnersWithBirthday, createCoupon, type OdooPartner } from "@vyro/odoo";
import { loadState } from "../agent/types.js";
import type { App } from "../context.js";
import { sendReplies } from "../pipeline/outbound.js";
import { createTestSession } from "../channels/webchat.js";
import { websiteCartsWithPhones, type CartWithPhone } from "./carts.js";
import { allProducts } from "./catalog.js";
import { getAutomationConfig, getStoreName } from "./settings.js";
import { ensureConversation, ensureCustomer, setConversationState, type ConversationRow, type CustomerRow } from "./store.js";

export const BIRTHDAY_PROGRAM = "Birthday 10%";

export interface RunOptions {
  dryRun?: boolean;
  /** Manual "Run now for test customer": only this phone, ignores the date window and earlier sends. */
  testPhone?: string | null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (m, key: string) => (key in vars ? vars[key] : m));
}

function langOf(customer: CustomerRow, partner: OdooPartner | null): Lang {
  if (customer.language) return customer.language;
  return partner?.lang?.startsWith("ar") ? "ar" : "en";
}

async function sentToday(app: App, job: AutomationJob): Promise<number> {
  const start = DateTime.now().setZone(app.cfg.TIMEZONE).startOf("day").toJSDate();
  const [{ count }] = await app.db
    .select({ count: sql<number>`count(*)::int` })
    .from(automationRuns)
    .where(and(eq(automationRuns.job, job), eq(automationRuns.status, "sent"), gte(automationRuns.sentAt, start)));
  return count;
}

async function alreadySent(app: App, job: AutomationJob, refKey: string): Promise<boolean> {
  const [row] = await app.db
    .select({ id: automationRuns.id })
    .from(automationRuns)
    .where(and(eq(automationRuns.job, job), eq(automationRuns.refKey, refKey), eq(automationRuns.status, "sent")))
    .limit(1);
  return Boolean(row);
}

async function hasWrittenBefore(app: App, customerId: string): Promise<boolean> {
  const [row] = await app.db
    .select({ id: messages.id })
    .from(messages)
    .innerJoin(conversations, eq(conversations.id, messages.conversationId))
    .where(and(eq(conversations.customerId, customerId), eq(messages.direction, "in")))
    .limit(1);
  return Boolean(row);
}

/**
 * Where an automated message goes. WhatsApp when it is connected.
 * In a manual test run without WhatsApp, the message goes to a web chat session of the test customer,
 * so the demo works before a phone is linked.
 */
async function target(app: App, customer: CustomerRow, phone: string, isTest: boolean): Promise<{ conversation: ConversationRow; via: string; url?: string } | null> {
  const wa = app.channels.get("whatsapp");
  const [known] = await app.db
    .select()
    .from(conversations)
    .where(and(eq(conversations.customerId, customer.id), eq(conversations.channel, "whatsapp")))
    .orderBy(desc(conversations.createdAt))
    .limit(1);
  const jid = known?.address || phoneToJid(phone);
  if (wa?.isReady(jid)) return { conversation: await ensureConversation(app, customer, "whatsapp", jid), via: "WhatsApp" };
  if (!isTest) return null;
  const [chat] = await app.db
    .select()
    .from(conversations)
    .where(and(eq(conversations.customerId, customer.id), eq(conversations.channel, "webchat")))
    .orderBy(desc(conversations.lastMessageAt))
    .limit(1);
  if (chat?.address) return { conversation: chat, via: "web chat", url: `${app.cfg.BOT_PUBLIC_URL}/?session=${chat.address}` };
  const session = createTestSession(app, { phone });
  const conversation = await ensureConversation(app, customer, "webchat", session.sessionId);
  return { conversation, via: "web chat", url: `${app.cfg.BOT_PUBLIC_URL}/?session=${session.sessionId}` };
}

async function record(app: App, job: AutomationJob, customer: CustomerRow | null, refKey: string, status: AutomationRun["status"], detail: string, preview: string | null, extra: Record<string, unknown> = {}): Promise<void> {
  await app.db.insert(automationRuns).values({ job, customerId: customer?.id ?? null, refKey, status, detail, payloadJson: { preview, ...extra } });
}

function result(status: AutomationRun["status"], message: string, preview?: string, chatUrl?: string): AutomationRunResult {
  return { ok: status === "sent" || status === "dry_run", status, message, preview, chatUrl };
}

async function gap(app: App, index: number): Promise<void> {
  const [min, max] = app.runtime.automationGapMs;
  if (index > 0 && max > 0) await sleep(min + Math.random() * (max - min));
}

/* ------------------------------------------------------------------ */
/* Birthday                                                            */
/* ------------------------------------------------------------------ */

export async function runBirthdayJob(app: App, opts: RunOptions = {}): Promise<AutomationRunResult[]> {
  const cfg = await getAutomationConfig(app, "birthday");
  const isTest = Boolean(opts.testPhone);
  if (!cfg.enabled && !isTest) return [];
  const now = DateTime.now().setZone(app.cfg.TIMEZONE);
  let partners: OdooPartner[];
  if (isTest) {
    const p = await findPartnerByPhone(app.odoo, opts.testPhone!, app.cfg.DEFAULT_PHONE_REGION);
    if (!p) return [result("skipped", `No customer with the phone ${opts.testPhone} exists in Odoo.`)];
    partners = [p];
  } else {
    partners = await partnersWithBirthday(app.odoo, now.toFormat("MM-dd"));
  }
  const storeName = await getStoreName(app);
  const out: AutomationRunResult[] = [];
  let sent = 0;
  for (const partner of partners) {
    const phone = normalizePhone(partner.phone, app.cfg.DEFAULT_PHONE_REGION);
    if (!phone) continue;
    const refKey = `${partner.id}:${now.year}`;
    const customer = await ensureCustomer(app, phone, { name: partner.name });
    const lang = langOf(customer, partner);
    const firstName = (customer.name || partner.name || "").split(" ")[0];
    const template = lang === "ar" ? cfg.templateAr : cfg.templateEn;

    if (!partner.optIn || customer.optedOutAt) {
      out.push(result("skipped", `${partner.name} has not opted in to WhatsApp messages.`));
      if (!opts.dryRun) await record(app, "birthday", customer, refKey, "skipped", "No opt-in", null);
      continue;
    }
    if (!isTest) {
      if (await alreadySent(app, "birthday", refKey)) continue;
      if (!(await hasWrittenBefore(app, customer.id))) {
        await record(app, "birthday", customer, refKey, "skipped", "Customer has not messaged the store before", null);
        continue;
      }
      if ((await sentToday(app, "birthday")) >= cfg.dailyLimit) {
        out.push(result("skipped", "Daily limit reached."));
        break;
      }
    }
    if (opts.dryRun) {
      const preview = renderTemplate(template, { name: firstName, store: storeName, code: "BDAY-XXXXXX" });
      await record(app, "birthday", customer, refKey, "dry_run", "Dry run, nothing sent", preview);
      out.push(result("dry_run", `Dry run for ${partner.name}. Nothing was sent.`, preview));
      continue;
    }
    try {
      const dest = await target(app, customer, phone, isTest);
      if (!dest) {
        await record(app, "birthday", customer, refKey, "failed", "WhatsApp is not connected", null);
        out.push(result("failed", "WhatsApp is not connected. Connect it in Settings and run again."));
        continue;
      }
      await gap(app, sent);
      const coupon = await createCoupon(app.odoo, { programName: BIRTHDAY_PROGRAM, partnerId: partner.id, validDays: 14, prefix: "BDAY" });
      const preview = renderTemplate(template, { name: firstName, store: storeName, code: coupon.code });
      await sendReplies(app, dest.conversation, [{ type: "text", text: preview }], { sender: "bot", intent: "automation_birthday", instant: true, extraMeta: { automation: "birthday" } });
      // The assistant remembers the code, so an order in this chat gets the discount without retyping it.
      const state = loadState(dest.conversation.stateJson);
      state.coupon = coupon.code;
      state.greeted = true;
      await setConversationState(app, dest.conversation.id, state as unknown as Record<string, unknown>);
      await record(app, "birthday", customer, refKey, "sent", `Sent on ${dest.via}. Coupon ${coupon.code}, valid until ${coupon.expires}`, preview, { code: coupon.code, partnerId: partner.id });
      out.push(result("sent", `Birthday message sent to ${partner.name} on ${dest.via} with the coupon ${coupon.code}.${dest.url ? " WhatsApp is not connected, so it went to the test chat." : ""}`, preview, dest.url));
      sent++;
    } catch (err) {
      app.log.error({ err: (err as Error).message }, "Birthday automation failed");
      await record(app, "birthday", customer, refKey, "failed", (err as Error).message.slice(0, 200), null);
      out.push(result("failed", `Could not send the birthday message: ${(err as Error).message}`));
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Abandoned cart                                                      */
/* ------------------------------------------------------------------ */

const odooTime = (d: DateTime) => d.toUTC().toFormat("yyyy-MM-dd HH:mm:ss");

export async function runAbandonedCartJob(app: App, opts: RunOptions = {}): Promise<AutomationRunResult[]> {
  const cfg: AutomationConfig = await getAutomationConfig(app, "abandoned_cart");
  const isTest = Boolean(opts.testPhone);
  if (!cfg.enabled && !isTest) return [];
  const now = DateTime.now();
  let carts: CartWithPhone[];
  if (isTest) {
    carts = (await websiteCartsWithPhones(app)).filter((c) => c.phone === opts.testPhone).slice(0, 1);
    if (carts.length === 0) return [result("skipped", "The test customer has no open cart on the website. Add items to the cart on the Odoo shop first, then run again.")];
  } else {
    carts = await websiteCartsWithPhones(app, { changedBefore: odooTime(now.minus({ hours: cfg.delayHours })), changedAfter: odooTime(now.minus({ hours: cfg.maxAgeHours })) });
  }
  const products = await allProducts(app);
  const out: AutomationRunResult[] = [];
  let sent = 0;
  for (const cart of carts) {
    if (!cart.phone) continue;
    const refKey = String(cart.orderId);
    const partner = await getPartner(app.odoo, cart.partnerId).catch(() => null);
    const customer = await ensureCustomer(app, cart.phone, { name: cart.partnerName });
    const lang = langOf(customer, partner);
    const firstName = (customer.name || cart.partnerName || "").split(" ")[0];
    const names = cart.items.map((i) => {
      const p = products.find((x) => x.id === i.templateId);
      const name = p ? (lang === "ar" && p.nameAr ? p.nameAr : p.name) : i.name;
      return i.qty > 1 ? `${name} x${i.qty}` : name;
    });
    const preview = renderTemplate(lang === "ar" ? cfg.templateAr : cfg.templateEn, { name: firstName, products: names.join(lang === "ar" ? "، " : ", "), cart_link: cart.cartUrl });

    if (!partner?.optIn || customer.optedOutAt) {
      out.push(result("skipped", `${cart.partnerName} has not opted in to WhatsApp messages.`));
      if (!opts.dryRun && !(await alreadySent(app, "abandoned_cart", refKey))) await record(app, "abandoned_cart", customer, `${refKey}:noopt`, "skipped", "No opt-in", null);
      continue;
    }
    if (!isTest) {
      if (await alreadySent(app, "abandoned_cart", refKey)) continue;
      if (!(await hasWrittenBefore(app, customer.id))) continue;
      if ((await sentToday(app, "abandoned_cart")) >= cfg.dailyLimit) {
        out.push(result("skipped", "Daily limit reached."));
        break;
      }
    }
    if (opts.dryRun) {
      await record(app, "abandoned_cart", customer, refKey, "dry_run", "Dry run, nothing sent", preview);
      out.push(result("dry_run", `Dry run for ${cart.partnerName}. Nothing was sent.`, preview));
      continue;
    }
    try {
      const dest = await target(app, customer, cart.phone, isTest);
      if (!dest) {
        await record(app, "abandoned_cart", customer, refKey, "failed", "WhatsApp is not connected", null);
        out.push(result("failed", "WhatsApp is not connected. Connect it in Settings and run again."));
        continue;
      }
      await gap(app, sent);
      await sendReplies(app, dest.conversation, [{ type: "text", text: preview }], { sender: "bot", intent: "automation_abandoned_cart", instant: true, extraMeta: { automation: "abandoned_cart" } });
      // The next reply of the customer is read as an answer to "shall I help you complete the order?".
      const state = loadState(dest.conversation.stateJson);
      state.pending = "resume_cart";
      state.greeted = true;
      await setConversationState(app, dest.conversation.id, state as unknown as Record<string, unknown>);
      await record(app, "abandoned_cart", customer, refKey, "sent", `Sent on ${dest.via}. Cart ${cart.name}`, preview, { orderId: cart.orderId });
      out.push(result("sent", `Cart reminder sent to ${cart.partnerName} on ${dest.via}.${dest.url ? " WhatsApp is not connected, so it went to the test chat." : ""}`, preview, dest.url));
      sent++;
    } catch (err) {
      app.log.error({ err: (err as Error).message }, "Abandoned cart automation failed");
      await record(app, "abandoned_cart", customer, refKey, "failed", (err as Error).message.slice(0, 200), null);
      out.push(result("failed", `Could not send the reminder: ${(err as Error).message}`));
    }
  }
  return out;
}

export function testPhone(app: App, given?: string | null): string {
  return normalizePhone(given || app.cfg.DEMO_TEST_PHONE || app.cfg.STAFF_ALERT_NUMBER || "+96890000001", app.cfg.DEFAULT_PHONE_REGION) ?? "+96890000001";
}

/** "Run now for test customer" from the dashboard. */
export async function runAutomationTest(app: App, job: AutomationJob, opts: { dryRun?: boolean; phone?: string | null } = {}): Promise<AutomationRunResult> {
  const phone = testPhone(app, opts.phone);
  try {
    const results = job === "birthday" ? await runBirthdayJob(app, { dryRun: opts.dryRun, testPhone: phone }) : await runAbandonedCartJob(app, { dryRun: opts.dryRun, testPhone: phone });
    return results[0] ?? result("skipped", "Nothing to send for the test customer.");
  } catch (err) {
    app.log.error({ err: (err as Error).message }, "Automation test run failed");
    return result("failed", `The run failed: ${(err as Error).message}`);
  }
}

export async function automationHistory(app: App, limit = 50): Promise<AutomationRun[]> {
  const rows = await app.db
    .select({ r: automationRuns, name: customers.name, phone: customers.phoneE164 })
    .from(automationRuns)
    .leftJoin(customers, eq(customers.id, automationRuns.customerId))
    .orderBy(desc(automationRuns.sentAt))
    .limit(limit);
  return rows.map(({ r, name, phone }) => ({
    id: r.id,
    job: r.job as AutomationJob,
    customerName: name,
    customerPhone: phone,
    status: r.status,
    detail: r.detail,
    preview: (r.payloadJson as { preview?: string | null }).preview ?? null,
    sentAt: r.sentAt.toISOString(),
  }));
}
