import { normalizePhone } from "@vyro/core";
import { findWebsiteCarts, type WebsiteCart } from "@vyro/odoo";
import type { App } from "../context.js";
import { isPhoneKey, type CustomerRow } from "./store.js";

export interface CartWithPhone extends WebsiteCart {
  phone: string | null;
}

/** Open website carts with the normalised phone of their customer. */
export async function websiteCartsWithPhones(app: App, window: { changedBefore?: string; changedAfter?: string } = {}): Promise<CartWithPhone[]> {
  const carts = await findWebsiteCarts(app.odoo, { publicUrl: app.cfg.odooPublicUrl, ...window });
  if (carts.length === 0) return [];
  const partners = await app.odoo.read<{ id: number; phone: string | false; mobile: string | false }>("res.partner", [...new Set(carts.map((c) => c.partnerId))], ["phone", "mobile"]);
  const phones = new Map(partners.map((p) => [p.id, normalizePhone((p.phone || p.mobile || "") as string, app.cfg.DEFAULT_PHONE_REGION)]));
  return carts.map((c) => ({ ...c, phone: phones.get(c.partnerId) ?? null }));
}

/** The customer's open website cart, matched by phone so duplicate Odoo contacts still match. */
export async function openCartFor(app: App, customer: CustomerRow): Promise<CartWithPhone | null> {
  if (!isPhoneKey(customer.phoneE164)) return null;
  const carts = await websiteCartsWithPhones(app);
  return carts.find((c) => c.phone === customer.phoneE164) ?? null;
}
