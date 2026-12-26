import type { CatalogProduct, OfferView } from "@vyro/core";
import { fetchPrograms, type OdooProgram } from "@vyro/odoo";
import type { App } from "../context.js";
import { activeInstructions } from "./knowledge.js";

let cache: { programs: OdooProgram[]; at: number } | null = null;

export async function odooPrograms(app: App): Promise<OdooProgram[]> {
  if (cache && Date.now() - cache.at < 60_000) return cache.programs;
  const programs = await fetchPrograms(app.odoo);
  cache = { programs, at: Date.now() };
  return programs;
}

export function invalidateOffers(): void {
  cache = null;
}

const OFFER_WORDS = /(\d+\s?%|discount|offer|free|gift box|promo|sale|buy \d|خصم|عرض|مجان|هدية مجانية|تخفيض)/i;

/** Plain English sentence for an Odoo program. Amounts carry the currency code so they read as money. */
export function describeProgram(p: OdooProgram, currency = ""): string {
  const amount = (v: number) => (currency ? `${v} ${currency}` : String(v));
  const reward = p.rewards[0];
  if (!reward) return p.name;
  const cats = p.rules.map((r) => r.categoryName).filter(Boolean);
  const min = p.rules.find((r) => r.minimumAmount > 0)?.minimumAmount;
  if (p.programType === "gift_card") return "Gift cards can be bought and used as payment.";
  if (reward.type === "shipping") return min ? `Free delivery on orders of ${amount(min)} or more.` : "Free delivery.";
  if (reward.type === "discount") {
    const on = reward.applicability === "cheapest" ? "off the cheaper item" : "off the order";
    if (p.trigger === "with_code") return `${reward.discount}% ${on} with a personal code.`;
    if (cats.length >= 2) return `Buy one item from ${cats.join(" and one from ")} in the same order and get ${reward.discount}% ${on}.`;
    if (cats.length === 1) return `${reward.discount}% ${on} when you buy from ${cats[0]}.`;
    return `${reward.discount}% ${on}${min ? ` on orders of ${amount(min)} or more` : ""}.`;
  }
  return reward.description || p.name;
}

/** Odoo loyalty programs plus offers staff typed in the instructions panel. */
export async function listOffers(app: App, sessionKey?: string): Promise<OfferView[]> {
  const offers: OfferView[] = [];
  try {
    for (const p of await odooPrograms(app)) {
      offers.push({ id: `odoo:${p.id}`, source: "odoo", name: p.name, description: describeProgram(p, app.cfg.CURRENCY), programType: p.programType, active: true, endsAt: p.dateTo });
    }
  } catch (err) {
    app.log.warn({ err: (err as Error).message }, "Could not read Odoo offers");
  }
  for (const i of await activeInstructions(app, sessionKey)) {
    if (OFFER_WORDS.test(i.text)) offers.push({ id: `staff:${i.id}`, source: "staff", name: i.text.split(/[.:\n]/)[0].slice(0, 80), description: i.text, active: true });
  }
  return offers;
}

export interface BundleHint {
  programId: number;
  name: string;
  discount: number;
  haveCategory: string;
  missingCategory: string;
}

/** A bundle promotion the cart half qualifies for: one of the two categories is present, the other is missing. */
export async function bundleHint(app: App, cartProducts: CatalogProduct[]): Promise<BundleHint | null> {
  if (cartProducts.length === 0) return null;
  let programs: OdooProgram[];
  try {
    programs = await odooPrograms(app);
  } catch {
    return null;
  }
  const have = new Set(cartProducts.map((p) => p.category.toLowerCase()));
  for (const p of programs) {
    if (p.programType !== "promotion" || p.trigger !== "auto") continue;
    const cats = [...new Set(p.rules.map((r) => r.categoryName).filter(Boolean))];
    const reward = p.rewards.find((r) => r.type === "discount");
    if (cats.length !== 2 || !reward) continue;
    const present = cats.filter((c) => have.has(c.toLowerCase()));
    if (present.length === 1) {
      return { programId: p.id, name: p.name, discount: reward.discount, haveCategory: present[0], missingCategory: cats.find((c) => c !== present[0])! };
    }
  }
  return null;
}

/** Free delivery threshold from the Odoo promotion, or null when there is none. */
export async function freeDeliveryThreshold(app: App): Promise<number | null> {
  try {
    const p = (await odooPrograms(app)).find((x) => x.rewards.some((r) => r.type === "shipping") && x.trigger === "auto");
    return p?.rules.find((r) => r.minimumAmount > 0)?.minimumAmount ?? null;
  } catch {
    return null;
  }
}
