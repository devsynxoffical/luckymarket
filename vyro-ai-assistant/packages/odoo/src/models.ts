import { normalizePhone } from "@vyro/core";
import { m2oId, m2oName, OdooClient, OdooError, str, type Domain } from "./client.js";

/* ------------------------------------------------------------------ */
/* Custom fields                                                       */
/* ------------------------------------------------------------------ */

export const CUSTOM_FIELDS: { model: string; name: string; label: string; ttype: string }[] = [
  { model: "product.template", name: "x_material", label: "Material", ttype: "char" },
  { model: "product.template", name: "x_occasion", label: "Occasions (comma separated)", ttype: "char" },
  { model: "product.template", name: "x_color", label: "Colour", ttype: "char" },
  { model: "product.template", name: "x_size_info", label: "Size information", ttype: "char" },
  { model: "product.template", name: "x_name_ar", label: "Arabic name", ttype: "char" },
  { model: "product.template", name: "x_description_ar", label: "Arabic description", ttype: "text" },
  { model: "product.template", name: "x_ai_translated", label: "Arabic text written by AI (needs review)", ttype: "boolean" },
  { model: "res.partner", name: "x_birthday", label: "Birthday", ttype: "date" },
  { model: "res.partner", name: "x_whatsapp_opt_in", label: "WhatsApp marketing opt-in", ttype: "boolean" },
];

/** Creates the custom fields the assistant needs. Safe to run again: existing fields are skipped. */
export async function ensureCustomFields(client: OdooClient): Promise<string[]> {
  const created: string[] = [];
  for (const f of CUSTOM_FIELDS) {
    const existing = await client.search("ir.model.fields", [["model", "=", f.model], ["name", "=", f.name]]);
    if (existing.length) continue;
    const [modelId] = await client.search("ir.model", [["model", "=", f.model]]);
    await client.create("ir.model.fields", {
      name: f.name,
      field_description: f.label,
      model_id: modelId,
      ttype: f.ttype,
      state: "manual",
    });
    created.push(`${f.model}.${f.name}`);
  }
  return created;
}

/* ------------------------------------------------------------------ */
/* Catalog                                                             */
/* ------------------------------------------------------------------ */

export interface OdooVariant {
  id: number;
  name: string;
  attributes: Record<string, string>;
  price: number;
  stock: number;
}

export interface OdooProduct {
  id: number;
  name: string;
  nameAr: string;
  category: string;
  price: number;
  description: string;
  descriptionAr: string;
  material: string;
  color: string;
  sizeInfo: string;
  occasions: string[];
  aiTranslated: boolean;
  websiteUrl: string | null;
  isService: boolean;
  writeDate: string;
  variants: OdooVariant[];
}

const TEMPLATE_FIELDS = [
  "name", "list_price", "description_sale", "categ_id", "public_categ_ids", "website_url", "is_published",
  "product_variant_ids", "type", "is_storable", "write_date",
  "x_material", "x_occasion", "x_color", "x_size_info", "x_name_ar", "x_description_ar", "x_ai_translated",
];

/** Reads every published, sellable product with its variants and live stock. */
export async function fetchCatalog(client: OdooClient): Promise<OdooProduct[]> {
  const templates = await client.searchRead<Record<string, unknown>>(
    "product.template",
    [["is_published", "=", true], ["sale_ok", "=", true]],
    TEMPLATE_FIELDS,
    { order: "id" },
  );
  if (templates.length === 0) return [];
  const variantIds = templates.flatMap((t) => (t.product_variant_ids as number[]) || []);
  const variants = await client.read<Record<string, unknown>>(
    "product.product",
    variantIds,
    ["display_name", "lst_price", "free_qty", "qty_available", "product_tmpl_id", "product_template_attribute_value_ids", "write_date"],
  );
  const ptavIds = [...new Set(variants.flatMap((v) => (v.product_template_attribute_value_ids as number[]) || []))];
  const ptavs = await client.read<Record<string, unknown>>("product.template.attribute.value", ptavIds, ["name", "attribute_id"]);
  const ptavMap = new Map(ptavs.map((p) => [p.id as number, { attr: m2oName(p.attribute_id), value: str(p.name) }]));

  const byTemplate = new Map<number, OdooVariant[]>();
  const variantWrite = new Map<number, string>();
  for (const v of variants) {
    const tmplId = m2oId(v.product_tmpl_id)!;
    const attributes: Record<string, string> = {};
    for (const pid of (v.product_template_attribute_value_ids as number[]) || []) {
      const p = ptavMap.get(pid);
      if (p) attributes[p.attr] = p.value;
    }
    const list = byTemplate.get(tmplId) ?? [];
    list.push({
      id: v.id as number,
      name: str(v.display_name),
      attributes,
      price: Number(v.lst_price) || 0,
      stock: Math.max(0, Math.floor(Number(v.free_qty) || 0)),
    });
    byTemplate.set(tmplId, list);
    const w = str(v.write_date);
    if (w > (variantWrite.get(tmplId) ?? "")) variantWrite.set(tmplId, w);
  }

  return templates.map((t) => {
    const id = t.id as number;
    const isService = t.type === "service" || !t.is_storable;
    return {
      id,
      name: str(t.name),
      nameAr: str(t.x_name_ar),
      category: m2oName(t.categ_id).split(" / ").pop() || "",
      price: Number(t.list_price) || 0,
      description: str(t.description_sale),
      descriptionAr: str(t.x_description_ar),
      material: str(t.x_material),
      color: str(t.x_color),
      sizeInfo: str(t.x_size_info),
      occasions: str(t.x_occasion).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
      aiTranslated: Boolean(t.x_ai_translated),
      websiteUrl: str(t.website_url) || null,
      isService,
      writeDate: [str(t.write_date), variantWrite.get(id) ?? ""].sort().pop() || "",
      variants: byTemplate.get(id) ?? [],
    };
  });
}

/** Returns the product image as base64 PNG or JPEG, or null when the product has none. */
export async function fetchProductImage(client: OdooClient, templateId: number): Promise<string | null> {
  const [row] = await client.read<{ image_1024: string | false }>("product.template", [templateId], ["image_1024"]);
  return row && typeof row.image_1024 === "string" ? row.image_1024 : null;
}

/* ------------------------------------------------------------------ */
/* Customers                                                           */
/* ------------------------------------------------------------------ */

export interface OdooPartner {
  id: number;
  name: string;
  phone: string;
  email: string;
  lang: string;
  birthday: string | null;
  optIn: boolean;
}

const PARTNER_FIELDS = ["name", "phone", "mobile", "email", "lang", "x_birthday", "x_whatsapp_opt_in"];

function mapPartner(p: Record<string, unknown>): OdooPartner {
  return {
    id: p.id as number,
    name: str(p.name),
    phone: str(p.phone) || str(p.mobile),
    email: str(p.email),
    lang: str(p.lang),
    birthday: str(p.x_birthday) || null,
    optIn: Boolean(p.x_whatsapp_opt_in),
  };
}

/** Finds a customer by phone. Compares normalised E.164 numbers, so any stored format matches. */
export async function findPartnerByPhone(client: OdooClient, e164: string, region = "OM"): Promise<OdooPartner | null> {
  const exact = await client.searchRead<Record<string, unknown>>(
    "res.partner",
    ["|", "|", ["phone_sanitized", "=", e164], ["phone", "=", e164], ["mobile", "=", e164]],
    PARTNER_FIELDS,
    { limit: 1, order: "id" },
  );
  if (exact.length) return mapPartner(exact[0]);
  // Fallback: numbers stored with spaces or without the country code. Match on the last digits, verify in code.
  const tail = e164.replace(/\D/g, "").slice(-7);
  const loose = await client.searchRead<Record<string, unknown>>(
    "res.partner",
    ["|", ["phone", "like", tail.slice(-4)], ["mobile", "like", tail.slice(-4)]],
    PARTNER_FIELDS,
    { limit: 50, order: "id" },
  );
  for (const p of loose) {
    for (const raw of [str(p.phone), str(p.mobile)]) {
      if (raw && normalizePhone(raw, region) === e164) return mapPartner(p);
    }
  }
  return null;
}

export async function getPartner(client: OdooClient, id: number): Promise<OdooPartner | null> {
  const [row] = await client.read<Record<string, unknown>>("res.partner", [id], PARTNER_FIELDS);
  return row ? mapPartner(row) : null;
}

export async function createPartner(
  client: OdooClient,
  values: { name: string; phone: string; email?: string; lang?: string; birthday?: string; optIn?: boolean },
): Promise<number> {
  const vals: Record<string, unknown> = { name: values.name, phone: values.phone };
  if (values.email) vals.email = values.email;
  if (values.birthday) vals.x_birthday = values.birthday;
  if (values.optIn !== undefined) vals.x_whatsapp_opt_in = values.optIn;
  const id = await client.create("res.partner", vals);
  if (values.lang) await setPartnerLang(client, id, values.lang);
  return id;
}

/** Sets the partner language only when that language is installed in Odoo. Never throws. */
export async function setPartnerLang(client: OdooClient, partnerId: number, lang: string): Promise<void> {
  const code = lang === "ar" ? "ar_001" : lang === "en" ? "en_US" : lang;
  try {
    const active = await client.search("res.lang", [["code", "=", code]]);
    if (active.length) await client.write("res.partner", [partnerId], { lang: code });
  } catch {
    // The language is informational for the assistant. Ignore failures.
  }
}

export async function updatePartner(
  client: OdooClient,
  id: number,
  values: { name?: string; email?: string; birthday?: string; lang?: string; optIn?: boolean },
): Promise<void> {
  const vals: Record<string, unknown> = {};
  if (values.name) vals.name = values.name;
  if (values.email) vals.email = values.email;
  if (values.birthday) vals.x_birthday = values.birthday;
  if (values.optIn !== undefined) vals.x_whatsapp_opt_in = values.optIn;
  if (Object.keys(vals).length) await client.write("res.partner", [id], vals);
  if (values.lang) await setPartnerLang(client, id, values.lang);
}

/** Partners whose birthday (month and day) is the given date, with a phone number and opt-in. */
export async function partnersWithBirthday(client: OdooClient, monthDay: string): Promise<OdooPartner[]> {
  const rows = await client.searchRead<Record<string, unknown>>(
    "res.partner",
    [["x_birthday", "!=", false], ["x_whatsapp_opt_in", "=", true]],
    PARTNER_FIELDS,
    { limit: 5000 },
  );
  return rows.map(mapPartner).filter((p) => p.birthday?.slice(5) === monthDay && p.phone);
}

/* ------------------------------------------------------------------ */
/* Orders and carts                                                    */
/* ------------------------------------------------------------------ */

export interface OrderLineView {
  productId: number | null;
  name: string;
  qty: number;
  unitPrice: number;
  total: number;
  kind: "product" | "discount" | "delivery";
}

export interface OrderQuote {
  orderId: number;
  name: string;
  state: string;
  lines: OrderLineView[];
  /** Sum of product lines before discounts and delivery. */
  subtotal: number;
  /** Positive number: total of all discount lines. */
  discountTotal: number;
  discounts: { name: string; amount: number }[];
  deliveryFee: number;
  /** True when a free delivery reward cancels the delivery fee. */
  freeDelivery: boolean;
  total: number;
  couponError?: string;
}

export interface CartItem {
  /** product.product id (variant). */
  variantId: number;
  qty: number;
}

let deliveryCache: { carrierId: number; productId: number } | null = null;

async function deliveryCarrier(client: OdooClient): Promise<{ carrierId: number; productId: number }> {
  if (deliveryCache) return deliveryCache;
  const [carrier] = await client.searchRead<{ id: number; product_id: unknown }>("delivery.carrier", [], ["product_id"], {
    limit: 1,
    order: "sequence, id",
  });
  if (!carrier) throw new OdooError("No delivery method is configured in Odoo", "odoo");
  deliveryCache = { carrierId: carrier.id, productId: m2oId(carrier.product_id)! };
  return deliveryCache;
}

/**
 * Lets Odoo claim every promotion the order qualifies for.
 * This is the same thing the "Promotions" button does in the Odoo sales screen.
 */
async function applyRewards(client: OdooClient, orderId: number, preferredRewardIds: number[] = []): Promise<void> {
  const tried = new Set<number>();
  for (let i = 0; i < 8; i++) {
    const res = await client.call<unknown>("sale.order", "action_open_reward_wizard", [[orderId]]);
    if (res === true || !res) return;
    const wizardId = await client.create("sale.loyalty.reward.wizard", { order_id: orderId });
    const [wizard] = await client.read<{ reward_ids: number[] }>("sale.loyalty.reward.wizard", [wizardId], ["reward_ids"]);
    const candidates = (wizard?.reward_ids ?? []).filter((r) => !tried.has(r));
    if (candidates.length === 0) return;
    const pick = candidates.find((r) => preferredRewardIds.includes(r)) ?? candidates[0];
    tried.add(pick);
    try {
      await client.write("sale.loyalty.reward.wizard", [wizardId], { selected_reward_id: pick });
      await client.call("sale.loyalty.reward.wizard", "action_apply", [[wizardId]]);
    } catch (err) {
      if (!(err instanceof OdooError) || err.kind !== "odoo") throw err;
      // A reward that cannot be combined with another one: skip it and try the rest.
    }
  }
}

async function applyCoupon(client: OdooClient, orderId: number, code: string): Promise<string | null> {
  try {
    const wizardId = await client.create("sale.loyalty.coupon.wizard", { order_id: orderId, coupon_code: code });
    const action = await client.call<{ context?: { default_reward_ids?: number[] } } | boolean>(
      "sale.loyalty.coupon.wizard",
      "action_apply",
      [[wizardId]],
    );
    const preferred = typeof action === "object" && action ? action.context?.default_reward_ids ?? [] : [];
    await applyRewards(client, orderId, preferred);
    return null;
  } catch (err) {
    if (err instanceof OdooError && err.kind === "odoo") return err.message.split("\n")[0];
    throw err;
  }
}

export async function readOrderQuote(client: OdooClient, orderId: number): Promise<OrderQuote> {
  const [order] = await client.read<Record<string, unknown>>("sale.order", [orderId], ["name", "state", "amount_total"]);
  if (!order) throw new OdooError(`Order ${orderId} not found`, "odoo");
  const rawLines = await client.searchRead<Record<string, unknown>>(
    "sale.order.line",
    [["order_id", "=", orderId], ["display_type", "=", false]],
    ["name", "product_id", "product_uom_qty", "price_unit", "price_total", "is_reward_line", "is_delivery", "reward_id"],
    { order: "sequence, id" },
  );
  const rewardIds = [...new Set(rawLines.map((l) => m2oId(l.reward_id)).filter((x): x is number => x !== null))];
  const rewards = await client.read<{ id: number; reward_type: string; program_id: unknown }>("loyalty.reward", rewardIds, ["reward_type", "program_id"]);
  const rewardMap = new Map(rewards.map((r) => [r.id, r]));

  const lines: OrderLineView[] = [];
  const discounts: { name: string; amount: number }[] = [];
  let subtotal = 0;
  let deliveryFee = 0;
  let freeDelivery = false;
  for (const l of rawLines) {
    const total = Number(l.price_total) || 0;
    const base = {
      productId: m2oId(l.product_id),
      name: str(l.name).split("\n")[0],
      qty: Number(l.product_uom_qty) || 0,
      unitPrice: Number(l.price_unit) || 0,
      total,
    };
    if (l.is_delivery) {
      deliveryFee += total;
      lines.push({ ...base, kind: "delivery" });
    } else if (l.is_reward_line) {
      const reward = rewardMap.get(m2oId(l.reward_id) ?? -1);
      const program = reward ? m2oName(reward.program_id) : base.name;
      if (reward?.reward_type === "shipping") {
        // A free delivery reward cancels the delivery line. It is reported as free delivery, not as a discount.
        freeDelivery = true;
        deliveryFee -= Math.abs(total);
      } else {
        discounts.push({ name: program || base.name, amount: Math.abs(total) });
      }
      lines.push({ ...base, name: program || base.name, kind: "discount" });
    } else {
      subtotal += total;
      lines.push({ ...base, kind: "product" });
    }
  }
  return {
    orderId,
    name: str(order.name),
    state: str(order.state),
    lines,
    subtotal,
    discountTotal: discounts.reduce((s, d) => s + d.amount, 0),
    discounts,
    deliveryFee: Math.max(0, Math.round(deliveryFee * 1000) / 1000),
    freeDelivery,
    total: Number(order.amount_total) || 0,
  };
}

/**
 * Builds or updates a draft sale order and lets Odoo price it: promotions, coupons, delivery.
 * The assistant never computes a discount itself, it only reads the amounts back.
 */
export async function quoteCart(
  client: OdooClient,
  input: {
    partnerId: number;
    items: CartItem[];
    delivery?: { fee: number; label: string } | null;
    couponCode?: string | null;
    existingOrderId?: number | null;
    note?: string;
  },
): Promise<OrderQuote> {
  const lineCmds: unknown[] = input.items.map((it) => [0, 0, { product_id: it.variantId, product_uom_qty: it.qty }]);
  let carrierId: number | false = false;
  if (input.delivery) {
    const d = await deliveryCarrier(client);
    carrierId = d.carrierId;
    lineCmds.push([
      0, 0,
      { product_id: d.productId, product_uom_qty: 1, price_unit: input.delivery.fee, is_delivery: true, name: input.delivery.label },
    ]);
  }

  let orderId = input.existingOrderId ?? null;
  if (orderId) {
    const [existing] = await client.read<{ state: string; partner_id: unknown }>("sale.order", [orderId], ["state", "partner_id"]).catch(() => []);
    if (!existing || existing.state !== "draft" || m2oId(existing.partner_id) !== input.partnerId) orderId = null;
  }
  if (orderId) {
    await client.write("sale.order", [orderId], { carrier_id: carrierId, note: input.note ?? false, order_line: [[5, 0, 0], ...lineCmds] });
  } else {
    orderId = await client.create("sale.order", {
      partner_id: input.partnerId,
      require_payment: true,
      require_signature: false,
      carrier_id: carrierId,
      note: input.note ?? false,
      order_line: lineCmds,
    });
  }

  await applyRewards(client, orderId);
  let couponError: string | undefined;
  if (input.couponCode) {
    const err = await applyCoupon(client, orderId, input.couponCode.trim());
    if (err) couponError = err;
  }
  const quote = await readOrderQuote(client, orderId);
  return couponError ? { ...quote, couponError } : quote;
}

/** Sends the quotation (customer pays on the portal) or confirms it at once. Returns the payment link. */
export async function finalizeOrder(
  client: OdooClient,
  orderId: number,
  opts: { mode: "quotation" | "confirm"; publicUrl: string },
): Promise<{ name: string; state: string; paymentUrl: string; total: number }> {
  if (opts.mode === "confirm") await client.call("sale.order", "action_confirm", [[orderId]]);
  else await client.call("sale.order", "action_quotation_sent", [[orderId]]);
  const portal = await client.call<string>("sale.order", "get_portal_url", [[orderId]]);
  const [order] = await client.read<{ name: string; state: string; amount_total: number }>("sale.order", [orderId], ["name", "state", "amount_total"]);
  return { name: order.name, state: order.state, paymentUrl: `${opts.publicUrl}${portal}`, total: order.amount_total };
}

export async function discardDraftOrder(client: OdooClient, orderId: number): Promise<void> {
  try {
    const [o] = await client.read<{ state: string }>("sale.order", [orderId], ["state"]);
    if (o?.state === "draft") await client.unlink("sale.order", [orderId]);
  } catch {
    // Nothing to clean up.
  }
}

export interface OrderSummary {
  id: number;
  name: string;
  date: string;
  state: string;
  total: number;
  paid: boolean;
  deliveryStatus: string;
  items: string[];
}

function orderPaid(o: Record<string, unknown>): boolean {
  return o.state === "sale" || (Number(o.amount_paid) || 0) >= (Number(o.amount_total) || 0) - 0.0005;
}

export async function listOrders(client: OdooClient, domain: Domain, limit = 10): Promise<OrderSummary[]> {
  const orders = await client.searchRead<Record<string, unknown>>(
    "sale.order",
    domain,
    ["name", "date_order", "state", "amount_total", "amount_paid", "delivery_status", "order_line"],
    { limit, order: "date_order desc, id desc" },
  );
  const lineIds = orders.flatMap((o) => (o.order_line as number[]) || []);
  const lines = await client.read<Record<string, unknown>>("sale.order.line", lineIds, ["order_id", "name", "is_delivery", "is_reward_line", "display_type"]);
  const itemsByOrder = new Map<number, string[]>();
  for (const l of lines) {
    if (l.is_delivery || l.is_reward_line || l.display_type) continue;
    const oid = m2oId(l.order_id)!;
    itemsByOrder.set(oid, [...(itemsByOrder.get(oid) ?? []), str(l.name).split("\n")[0]]);
  }
  return orders.map((o) => ({
    id: o.id as number,
    name: str(o.name),
    date: str(o.date_order),
    state: str(o.state),
    total: Number(o.amount_total) || 0,
    paid: orderPaid(o),
    deliveryStatus: str(o.delivery_status),
    items: itemsByOrder.get(o.id as number) ?? [],
  }));
}

/** Confirmed and sent orders of a customer, newest first. Website carts and drafts are left out. */
export function partnerOrders(client: OdooClient, partnerId: number, limit = 5): Promise<OrderSummary[]> {
  return listOrders(client, [["partner_id", "=", partnerId], ["state", "in", ["sent", "sale"]]], limit);
}

export async function orderStates(client: OdooClient, orderIds: number[]): Promise<Map<number, { state: string; paid: boolean }>> {
  const rows = await client.read<Record<string, unknown>>("sale.order", orderIds, ["state", "amount_total", "amount_paid"]);
  return new Map(rows.map((o) => [o.id as number, { state: str(o.state), paid: orderPaid(o) }]));
}

export interface WebsiteCart {
  orderId: number;
  name: string;
  partnerId: number;
  partnerName: string;
  writeDate: string;
  total: number;
  items: { variantId: number; templateId: number | null; name: string; qty: number }[];
  cartUrl: string;
}

/** Open website carts (draft website orders with lines). The time window filters on the last change. */
export async function findWebsiteCarts(
  client: OdooClient,
  opts: { publicUrl: string; partnerId?: number; changedBefore?: string; changedAfter?: string },
): Promise<WebsiteCart[]> {
  const domain: Domain = [["state", "=", "draft"], ["website_id", "!=", false], ["order_line", "!=", false]];
  if (opts.partnerId) domain.push(["partner_id", "=", opts.partnerId]);
  if (opts.changedBefore) domain.push(["write_date", "<=", opts.changedBefore]);
  if (opts.changedAfter) domain.push(["write_date", ">=", opts.changedAfter]);
  const orders = await client.searchRead<Record<string, unknown>>(
    "sale.order",
    domain,
    ["name", "partner_id", "write_date", "amount_total", "order_line"],
    { limit: 200, order: "write_date desc" },
  );
  const out: WebsiteCart[] = [];
  for (const o of orders) {
    const lines = await client.read<Record<string, unknown>>(
      "sale.order.line",
      (o.order_line as number[]) || [],
      ["product_id", "product_template_id", "name", "product_uom_qty", "is_delivery", "is_reward_line", "display_type"],
    );
    const items = lines
      .filter((l) => !l.is_delivery && !l.is_reward_line && !l.display_type && m2oId(l.product_id))
      .map((l) => ({
        variantId: m2oId(l.product_id)!,
        templateId: m2oId(l.product_template_id),
        name: str(l.name).split("\n")[0],
        qty: Number(l.product_uom_qty) || 1,
      }));
    if (items.length === 0) continue;
    // get_portal_url makes sure the order has an access token. Odoo restores the cart from it.
    const portal = await client.call<string>("sale.order", "get_portal_url", [[o.id as number]]);
    const token = new URLSearchParams(portal.split("?")[1] ?? "").get("access_token") ?? "";
    out.push({
      orderId: o.id as number,
      name: str(o.name),
      partnerId: m2oId(o.partner_id)!,
      partnerName: m2oName(o.partner_id),
      writeDate: str(o.write_date),
      total: Number(o.amount_total) || 0,
      items,
      cartUrl: `${opts.publicUrl}/shop/cart?access_token=${token}`,
    });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Offers and coupons                                                  */
/* ------------------------------------------------------------------ */

export interface OdooProgram {
  id: number;
  name: string;
  programType: string;
  trigger: string;
  dateTo: string | null;
  rules: { categoryName: string; minimumQty: number; minimumAmount: number }[];
  rewards: { type: string; description: string; discount: number; applicability: string; requiredPoints: number }[];
}

export async function fetchPrograms(client: OdooClient): Promise<OdooProgram[]> {
  const programs = await client.searchRead<Record<string, unknown>>(
    "loyalty.program",
    [["active", "=", true]],
    ["name", "program_type", "trigger", "date_to", "rule_ids", "reward_ids"],
    { order: "sequence, id" },
  );
  const rules = await client.read<Record<string, unknown>>(
    "loyalty.rule",
    programs.flatMap((p) => p.rule_ids as number[]),
    ["program_id", "product_category_id", "minimum_qty", "minimum_amount"],
  );
  const rewards = await client.read<Record<string, unknown>>(
    "loyalty.reward",
    programs.flatMap((p) => p.reward_ids as number[]),
    ["program_id", "reward_type", "description", "discount", "discount_applicability", "required_points"],
  );
  return programs.map((p) => ({
    id: p.id as number,
    name: str(p.name),
    programType: str(p.program_type),
    trigger: str(p.trigger),
    dateTo: str(p.date_to) || null,
    rules: rules
      .filter((r) => m2oId(r.program_id) === p.id)
      .map((r) => ({
        categoryName: m2oName(r.product_category_id).split(" / ").pop() || "",
        minimumQty: Number(r.minimum_qty) || 0,
        minimumAmount: Number(r.minimum_amount) || 0,
      })),
    rewards: rewards
      .filter((r) => m2oId(r.program_id) === p.id)
      .map((r) => ({
        type: str(r.reward_type),
        description: str(r.description),
        discount: Number(r.discount) || 0,
        applicability: str(r.discount_applicability),
        requiredPoints: Number(r.required_points) || 0,
      })),
  }));
}

function randomCode(prefix: string): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return `${prefix}-${out}`;
}

/** True when a code exists in Odoo as a coupon or as the code of an active promotion. Says nothing about expiry or usage. */
export async function couponExists(client: OdooClient, code: string): Promise<boolean> {
  const clean = code.trim();
  if (!clean) return false;
  const cards = await client.search("loyalty.card", [["code", "=ilike", clean]], { limit: 1 });
  if (cards.length) return true;
  const rules = await client.search("loyalty.rule", [["code", "=ilike", clean], ["program_id.active", "=", true]], { limit: 1 });
  return rules.length > 0;
}

/** Creates a single-use coupon of a coupon program for one customer. Returns the code. */
export async function createCoupon(
  client: OdooClient,
  input: { programName: string; partnerId: number; validDays: number; prefix?: string },
): Promise<{ code: string; expires: string; cardId: number }> {
  const [program] = await client.searchRead<{ id: number }>(
    "loyalty.program",
    [["name", "=", input.programName], ["program_type", "=", "coupons"]],
    ["id"],
    { limit: 1 },
  );
  if (!program) throw new OdooError(`Coupon program "${input.programName}" not found in Odoo`, "odoo");
  const expires = new Date(Date.now() + input.validDays * 86400_000).toISOString().slice(0, 10);
  const code = randomCode(input.prefix ?? "BDAY");
  const cardId = await client.create("loyalty.card", {
    program_id: program.id,
    partner_id: input.partnerId,
    points: 1,
    expiration_date: expires,
    code,
  });
  return { code, expires, cardId };
}
