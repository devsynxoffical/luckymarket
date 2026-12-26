import { DateTime } from "luxon";
import { z } from "zod";
import { normalizePhone, type CatalogProduct } from "@vyro/core";
import { botOrders } from "@vyro/db";
import { finalizeOrder, partnerOrders, quoteCart, type OrderQuote } from "@vyro/odoo";
import { getProducts, liveVariantStock, refreshProductsStock } from "../../services/catalog.js";
import { checkDelivery, todayIso, type DeliveryCheck } from "../../services/delivery.js";
import { recordEvent } from "../../services/store.js";
import type { CartLine, QuoteSnapshot } from "../types.js";
import { toolError, type ToolDef, type ToolError, type ToolSession } from "./session.js";

const itemSchema = z.object({
  product_id: z.coerce.number().int().positive(),
  variant_id: z.coerce.number().int().positive().optional(),
  quantity: z.coerce.number().int().min(1).max(50).optional().default(1),
});

const itemsJson = {
  type: "array",
  items: {
    type: "object",
    properties: { product_id: { type: "integer" }, variant_id: { type: "integer", description: "Only when the customer chose a size or variant" }, quantity: { type: "integer" } },
    required: ["product_id"],
  },
};

interface ResolvedCart {
  lines: CartLine[];
  products: CatalogProduct[];
}

async function resolveItems(session: ToolSession, items: z.infer<typeof itemSchema>[]): Promise<ResolvedCart | ToolError> {
  const products = await getProducts(session.app, [...new Set(items.map((i) => i.product_id))]);
  const lines: CartLine[] = [];
  for (const item of items) {
    const p = products.find((x) => x.id === item.product_id);
    if (!p) return toolError("not_found", `Product ${item.product_id} does not exist`);
    const variant = item.variant_id ? p.variants.find((v) => v.id === item.variant_id) : undefined;
    if (item.variant_id && !variant) return toolError("not_found", `Variant ${item.variant_id} does not belong to product ${p.id}`);
    lines.push({ productId: p.id, variantId: variant?.id ?? p.defaultVariantId, qty: item.quantity });
  }
  // Live stock, straight from Odoo, right before pricing.
  const live = await liveVariantStock(session.app, lines.map((l) => l.variantId));
  const short = lines.filter((l) => (live.get(l.variantId) ?? 0) < l.qty);
  if (short.length) {
    await refreshProductsStock(session.app, short.map((l) => l.productId));
    return {
      error: {
        code: "out_of_stock",
        message: `Not enough stock: ${short
          .map((l) => {
            const p = products.find((x) => x.id === l.productId)!;
            return `${p.name} (wanted ${l.qty}, available ${live.get(l.variantId) ?? 0})`;
          })
          .join("; ")}. Offer similar items with get_similar_products.`,
      },
      ...{ out_of_stock_product_ids: short.map((l) => l.productId) },
    } as ToolError;
  }
  return { lines, products };
}

function snapshot(quote: OrderQuote): QuoteSnapshot {
  return {
    orderRef: quote.name,
    lines: quote.lines.map((l) => ({ name: l.name, qty: l.qty, total: l.total, kind: l.kind })),
    subtotal: quote.subtotal,
    discounts: quote.discounts,
    deliveryFee: quote.deliveryFee,
    freeDelivery: quote.freeDelivery,
    total: quote.total,
  };
}

function quoteOutput(session: ToolSession, quote: OrderQuote, delivery: DeliveryCheck | null) {
  return {
    lines: quote.lines.map((l) => ({ name: l.name, quantity: l.qty, unit_price: l.unitPrice, total: l.total, total_text: session.money(l.total), kind: l.kind })),
    subtotal: quote.subtotal,
    subtotal_text: session.money(quote.subtotal),
    discounts: quote.discounts.map((d) => ({ name: d.name, amount: d.amount, amount_text: session.money(d.amount) })),
    delivery_fee: quote.deliveryFee,
    delivery_fee_text: session.money(quote.deliveryFee),
    free_delivery: quote.freeDelivery,
    total: quote.total,
    total_text: session.money(quote.total),
    currency: session.app.cfg.CURRENCY,
    coupon_error: quote.couponError ?? null,
    delivery: delivery ? { area: delivery.area, status: delivery.status, earliest_date: delivery.earliestDate, eta: delivery.eta } : null,
  };
}

async function priceCart(
  session: ToolSession,
  input: { items: z.infer<typeof itemSchema>[]; delivery_area?: string; coupon_code?: string; delivery_date?: string; note?: string },
): Promise<{ quote: OrderQuote; delivery: DeliveryCheck | null; cart: ResolvedCart } | ToolError> {
  const cart = await resolveItems(session, input.items);
  if ("error" in cart) return cart;
  let delivery: DeliveryCheck | null = null;
  if (input.delivery_area) {
    delivery = await checkDelivery(session.app, input.delivery_area, cart.products, input.delivery_date);
    if (delivery.blockedProductIds.length) {
      const names = cart.products.filter((p) => delivery!.blockedProductIds.includes(p.id)).map((p) => p.name);
      return toolError(
        "delivery_not_available",
        `${names.join(", ")} cannot be delivered to ${delivery.area}. Flowers are delivered only to: ${delivery.supportedAreas.map((a) => a.en).join(", ")}. Jewellery and gift cards can ship there.`,
      );
    }
  }
  const coupon = input.coupon_code?.trim() || session.state.coupon || undefined;
  const partnerId = await session.ensurePartner();
  const quote = await quoteCart(session.app.odoo, {
    partnerId,
    items: cart.lines.map((l) => ({ variantId: l.variantId, qty: l.qty })),
    delivery: delivery && delivery.fee > 0 ? { fee: delivery.fee, label: `Delivery: ${delivery.area}` } : null,
    couponCode: coupon,
    existingOrderId: session.state.draftOrderId,
    note: input.note,
  });
  session.state.draftOrderId = quote.orderId;
  session.state.cart = cart.lines;
  session.state.lastQuote = snapshot(quote);
  if (coupon) session.state.coupon = quote.couponError ? null : coupon;
  return { quote, delivery, cart };
}

export const calculateCartTool: ToolDef = {
  name: "calculate_cart",
  description:
    "Real total of a cart with all offers applied by Odoo. Always call this before stating a total. Pass delivery_area when known so the delivery fee is included, and coupon_code when the customer gave a code.",
  schema: z.object({ items: z.array(itemSchema).min(1).max(20), delivery_area: z.string().optional(), coupon_code: z.string().max(40).optional() }),
  jsonSchema: {
    type: "object",
    properties: { items: itemsJson, delivery_area: { type: "string" }, coupon_code: { type: "string" } },
    required: ["items"],
  },
  async run(session, input: any) {
    const priced = await priceCart(session, input);
    if ("error" in priced) return priced;
    await recordEvent(session.app, session.conversation.id, "cart_calculated", { total: priced.quote.total, productIds: priced.cart.lines.map((l) => l.productId) });
    return quoteOutput(session, priced.quote, priced.delivery);
  },
};

export const checkDeliveryTool: ToolDef = {
  name: "check_delivery",
  description: "Checks if an area is supported for the given products, the fee, the earliest delivery date and the same-day cutoff. Flowers only go to supported areas. Jewellery ships everywhere.",
  schema: z.object({
    area: z.string().min(1),
    product_ids: z.array(z.coerce.number().int().positive()).optional().default([]),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  }),
  jsonSchema: {
    type: "object",
    properties: { area: { type: "string" }, product_ids: { type: "array", items: { type: "integer" } }, date: { type: "string", description: "YYYY-MM-DD" } },
    required: ["area"],
  },
  async run(session, input: any) {
    const products = await getProducts(session.app, input.product_ids);
    const d = await checkDelivery(session.app, input.area, products, input.date);
    if (d.status !== "supported") await recordEvent(session.app, session.conversation.id, "delivery_restricted", { area: d.area, status: d.status });
    return {
      status: d.status,
      area: d.area,
      area_ar: d.areaAr,
      fee: d.fee,
      fee_text: session.money(d.fee),
      earliest_date: d.earliestDate,
      same_day_possible: d.sameDayPossible,
      same_day_cutoff: d.sameDayCutoff,
      requested_date_ok: d.requestedDateOk,
      eta: d.eta,
      eta_ar: d.etaAr,
      flowers_deliverable: d.status === "supported",
      blocked_product_ids: d.blockedProductIds,
      supported_areas: d.supportedAreas,
      note: d.note ?? null,
      today: todayIso(session.app),
    };
  },
};

export const createOrderTool: ToolDef = {
  name: "create_order",
  description:
    "Creates the order in Odoo after the customer confirmed the summary. Returns the order number and the payment link. Needs the delivery area. Payment happens only through the payment link.",
  schema: z.object({
    items: z.array(itemSchema).min(1).max(20),
    delivery_area: z.string().min(1),
    delivery_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    gift_message: z.string().max(500).optional(),
    recipient_name: z.string().max(120).optional(),
    recipient_phone: z.string().max(40).optional(),
    coupon_code: z.string().max(40).optional(),
  }),
  jsonSchema: {
    type: "object",
    properties: {
      items: itemsJson,
      delivery_area: { type: "string" },
      delivery_date: { type: "string", description: "YYYY-MM-DD" },
      gift_message: { type: "string" },
      recipient_name: { type: "string" },
      recipient_phone: { type: "string" },
      coupon_code: { type: "string" },
    },
    required: ["items", "delivery_area"],
  },
  async run(session, input: any) {
    const { app } = session;
    const zone = DateTime.now().setZone(app.cfg.TIMEZONE);
    const date: string | undefined = input.delivery_date;
    if (date && date < zone.toISODate()!) return toolError("invalid_date", "The delivery date is in the past");

    const recipientPhone = input.recipient_phone ? normalizePhone(input.recipient_phone, app.cfg.DEFAULT_PHONE_REGION) ?? input.recipient_phone : null;
    const noteLines = [
      `Delivery area: ${input.delivery_area}`,
      date ? `Delivery date: ${date}` : null,
      input.recipient_name ? `Recipient: ${input.recipient_name}${recipientPhone ? ` (${recipientPhone})` : ""}` : null,
      input.gift_message ? `Gift message: ${input.gift_message}` : null,
      `Ordered through the ${session.conversation.channel} assistant`,
    ].filter(Boolean);
    const priced = await priceCart(session, { ...input, note: noteLines.join("\n") });
    if ("error" in priced) return priced;
    const { quote, delivery, cart } = priced;
    if (delivery && date && !delivery.requestedDateOk) {
      return toolError("date_not_available", `Delivery on ${date} is not possible for ${delivery.area}. The earliest date is ${delivery.earliestDate}.`);
    }

    const done = await finalizeOrder(app.odoo, quote.orderId, { mode: app.cfg.ORDER_MODE, publicUrl: app.cfg.odooPublicUrl });
    await app.db
      .insert(botOrders)
      .values({
        conversationId: session.conversation.id,
        customerId: session.customer.id,
        odooOrderId: quote.orderId,
        name: done.name,
        amountTotal: done.total,
        state: done.state,
        paymentUrl: done.paymentUrl,
        itemsJson: cart.lines.map((l) => ({ ...l, name: cart.products.find((p) => p.id === l.productId)?.name })),
      })
      .onConflictDoNothing({ target: botOrders.odooOrderId });
    await recordEvent(app, session.conversation.id, "order_created", { order: done.name, total: done.total, productIds: cart.lines.map((l) => l.productId) });
    await refreshProductsStock(app, cart.lines.map((l) => l.productId)).catch(() => undefined);

    session.state.lastOrder = { name: done.name, paymentUrl: done.paymentUrl, total: done.total };
    session.state.cart = [];
    session.state.draftOrderId = null;
    session.state.lastQuote = null;
    session.state.coupon = null;
    session.state.stage = "idle";
    session.state.pending = null;
    return {
      order_number: done.name,
      total: done.total,
      total_text: session.money(done.total),
      payment_url: done.paymentUrl,
      delivery_area: delivery?.area ?? input.delivery_area,
      delivery_date: date ?? delivery?.earliestDate ?? null,
      delivery_eta: delivery?.eta ?? null,
      status: app.cfg.ORDER_MODE === "confirm" ? "confirmed" : "waiting_for_payment",
    };
  },
};

const STATE_TEXT: Record<string, string> = { draft: "being prepared", sent: "waiting for payment", sale: "confirmed", cancel: "cancelled" };
const DELIVERY_TEXT: Record<string, string> = { pending: "being prepared for delivery", started: "partly delivered", partial: "partly delivered", full: "delivered" };

export const getOrderStatusTool: ToolDef = {
  name: "get_order_status",
  description: "Status of the customer's latest order, or of the order with the given number. Only the current customer's orders are visible.",
  schema: z.object({ order_ref: z.string().max(40).optional() }),
  jsonSchema: { type: "object", properties: { order_ref: { type: "string" } } },
  async run(session, input: any) {
    if (!session.customer.odooPartnerId) return { found: false, orders: [] };
    const orders = await partnerOrders(session.app.odoo, session.customer.odooPartnerId, 10);
    const ref = input.order_ref?.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    const match = ref ? orders.filter((o) => o.name.replace(/[^A-Za-z0-9]/g, "").toUpperCase().includes(ref)) : orders.slice(0, 1);
    return {
      found: match.length > 0,
      orders: match.map((o) => ({
        order_number: o.name,
        date: o.date.slice(0, 10),
        status: o.state === "sale" && o.deliveryStatus ? DELIVERY_TEXT[o.deliveryStatus] ?? STATE_TEXT.sale : STATE_TEXT[o.state] ?? o.state,
        paid: o.paid,
        total: o.total,
        total_text: session.money(o.total),
        items: o.items,
      })),
    };
  },
};
