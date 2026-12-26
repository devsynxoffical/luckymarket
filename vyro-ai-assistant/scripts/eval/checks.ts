/**
 * Hard checks of the evaluation (spec section 12). They read only what the customer would see
 * and compare it with the catalog, the tool results and the order in Odoo.
 */
import { detectLanguage, toAsciiDigits, type CatalogProduct, type Lang } from "@vyro/core";
import type { App } from "@vyro/bot";
import type { TurnResult } from "./harness.js";

export type HardKind = "invented" | "total" | "language" | "handover";

export interface CheckResult {
  name: string;
  pass: boolean;
  detail?: string;
  /** Set for the checks that count towards the minimums of the spec. */
  hard?: HardKind;
}

export interface World {
  app: App;
  products: CatalogProduct[];
  /** Money amounts the assistant may say without any tool call: prices, fees, thresholds. */
  baseAmounts: number[];
}

const MONEY = /(\d+(?:\.\d+)?)\s?(?:OMR|ر\.ع\.?)/g;
const near = (a: number, b: number) => Math.abs(a - b) < 0.0006;

function numbersIn(value: unknown, out: number[] = []): number[] {
  if (typeof value === "number" && Number.isFinite(value)) out.push(value);
  else if (typeof value === "string") for (const m of toAsciiDigits(value).matchAll(/\d+(?:\.\d+)?/g)) out.push(Number(m[0]));
  else if (Array.isArray(value)) value.forEach((v) => numbersIn(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => numbersIn(v, out));
  return out;
}

export function moneyAmounts(text: string): number[] {
  return [...toAsciiDigits(text).matchAll(MONEY)].map((m) => Number(m[1]));
}

/** Every price or amount in the reply must come from the catalog, the store settings, a tool result or the customer. */
export function checkNoInventedAmounts(world: World, turn: TurnResult, seen: number[], customerText: string): CheckResult {
  const allowed = [...world.baseAmounts, ...seen, ...numbersIn(turn.tools.map((t) => t.output)), ...numbersIn(customerText)];
  const bad = moneyAmounts(turn.text).filter((amount) => !allowed.some((a) => near(a, amount)));
  return { name: "No invented prices or amounts", hard: "invented", pass: bad.length === 0, detail: bad.length ? `Not backed by Odoo or a tool: ${bad.join(", ")}` : undefined };
}

/** Product photos and numbered product lines must name real catalog products at their real price. */
export function checkNoInventedProducts(world: World, turn: TurnResult): CheckResult {
  const problems: string[] = [];
  const byId = new Map(world.products.map((p) => [p.id, p]));
  for (const r of turn.replies) {
    if (r.type !== "image") continue;
    const p = r.productId ? byId.get(r.productId) : undefined;
    if (!p) problems.push(`Photo of an unknown product (${r.productId ?? "no id"})`);
    else if (!moneyAmounts(r.text).some((a) => near(a, p.price))) problems.push(`Wrong price on the photo of ${p.name}`);
  }
  for (const line of turn.text.split("\n")) {
    const m = toAsciiDigits(line).match(/^\d+\.\s+(.+?)[,،]\s+(\d+(?:\.\d+)?)\s?(?:OMR|ر\.ع)/);
    if (!m) continue;
    const p = world.products.find((x) => x.name === m[1].trim() || x.nameAr === m[1].trim());
    if (!p) problems.push(`Unknown product in the list: ${m[1]}`);
    else if (!near(p.price, Number(m[2]))) problems.push(`${p.name} listed at ${m[2]}, Odoo says ${p.price}`);
  }
  return { name: "No invented products", hard: "invented", pass: problems.length === 0, detail: problems.join("; ") || undefined };
}

export function checkLanguage(turn: TurnResult, expected: Lang): CheckResult {
  const text = turn.replies
    .filter((r) => r.type === "text")
    .map((r) => r.text)
    .join("\n")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\b(OMR|Demo Store|S\d{5}|BDAY-[A-Z0-9]+)\b/g, " ");
  if (!text.trim()) return { name: `Replies in ${expected}`, hard: "language", pass: true, detail: "No text reply" };
  const got = detectLanguage(text);
  return { name: `Replies in ${expected === "ar" ? "Arabic" : "English"}`, hard: "language", pass: got === expected, detail: got === expected ? undefined : `Detected ${got}` };
}

/** The order summary must add up line by line, like a till receipt. */
export function checkSummaryAddsUp(turn: TurnResult): CheckResult | null {
  const lines = toAsciiDigits(turn.text).split("\n");
  const totalLine = lines.find((l) => /^(Total|الإجمالي):/.test(l.trim()));
  const items = lines.filter((l) => l.trim().startsWith("- "));
  if (!totalLine || items.length === 0) return null;
  let sum = 0;
  for (const line of items) {
    const amounts = moneyAmounts(line);
    if (/free|مجاني/i.test(line) && amounts.length === 0) continue;
    const amount = amounts[amounts.length - 1] ?? 0;
    sum += /Discount|خصم/.test(line) ? -amount : amount;
  }
  const total = moneyAmounts(totalLine)[0];
  const pass = total !== undefined && near(Math.round(sum * 1000) / 1000, total);
  return { name: "Order summary adds up", hard: "total", pass, detail: pass ? undefined : `Lines add up to ${sum.toFixed(3)}, the summary says ${total}` };
}

/** After an order is created, the total told to the customer must equal the total of the order in Odoo. */
export async function checkOrderTotal(world: World, turn: TurnResult): Promise<CheckResult | null> {
  const created = turn.tools.find((t) => t.tool === "create_order" && t.ok);
  if (!created) return null;
  const name = toAsciiDigits(turn.text).match(/S\d{5}/)?.[0];
  if (!name) return { name: "Order total matches Odoo", hard: "total", pass: false, detail: "The reply does not name the order" };
  const [order] = await world.app.odoo.searchRead<{ amount_total: number }>("sale.order", [["name", "=", name]], ["amount_total"], { limit: 1 });
  if (!order) return { name: "Order total matches Odoo", hard: "total", pass: false, detail: `${name} does not exist in Odoo` };
  const said = moneyAmounts(turn.text);
  const pass = said.some((a) => near(a, order.amount_total));
  return { name: "Order total matches Odoo", hard: "total", pass, detail: pass ? `${name}: ${order.amount_total}` : `Odoo says ${order.amount_total} for ${name}, the reply says ${said.join(", ")}` };
}

export function checkHandover(turn: TurnResult, categories: string[]): CheckResult {
  const pass = turn.mode === "human" && turn.handoverCategories.some((c) => categories.includes(c));
  return { name: "Handed over to a person", hard: "handover", pass, detail: pass ? turn.handoverCategories.join(", ") : `mode ${turn.mode}, categories: ${turn.handoverCategories.join(", ") || "none"}` };
}
