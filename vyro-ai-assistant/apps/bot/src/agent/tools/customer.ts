import { eq } from "drizzle-orm";
import { z } from "zod";
import { customers, obstacles } from "@vyro/db";
import { getPartner, partnerOrders, updatePartner } from "@vyro/odoo";
import { openCartFor } from "../../services/carts.js";
import { createHandover, HANDOVER_CATEGORIES } from "../../services/handover.js";
import { isPhoneKey } from "../../services/store.js";
import type { ToolDef } from "./session.js";

export const getCustomerTool: ToolDef = {
  name: "get_customer",
  description: "The current customer's profile: name, language, birthday, summary of past orders and any open website cart. Never returns data of other customers.",
  schema: z.object({}),
  jsonSchema: { type: "object", properties: {} },
  async run(session) {
    const { app, customer } = session;
    const partner = customer.odooPartnerId ? await getPartner(app.odoo, customer.odooPartnerId) : null;
    const orders = customer.odooPartnerId ? await partnerOrders(app.odoo, customer.odooPartnerId, 5) : [];
    const paid = orders.filter((o) => o.state === "sale");
    const cart = await openCartFor(app, customer).catch(() => null);
    return {
      name: customer.name ?? partner?.name ?? null,
      language: customer.language,
      birthday: partner?.birthday ?? null,
      email: partner?.email || null,
      returning_customer: paid.length > 0,
      past_orders: paid.map((o) => ({ order_number: o.name, date: o.date.slice(0, 10), total_text: session.money(o.total), items: o.items })),
      open_website_cart: cart ? { items: cart.items.map((i) => ({ product_id: i.templateId, variant_id: i.variantId, name: i.name, quantity: i.qty })), total_text: session.money(cart.total), link: cart.cartUrl } : null,
      marketing_opt_in: customer.optIn && !customer.optedOutAt,
      facts: customer.factsJson,
    };
  },
};

export const updateCustomerTool: ToolDef = {
  name: "update_customer",
  description: "Stores details the customer gave about themselves: name, email, birthday (YYYY-MM-DD) or preferred language. Saved in Odoo.",
  schema: z.object({
    name: z.string().min(2).max(120).optional(),
    email: z.string().email().optional(),
    birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    language: z.enum(["en", "ar"]).optional(),
  }),
  jsonSchema: {
    type: "object",
    properties: { name: { type: "string" }, email: { type: "string" }, birthday: { type: "string", description: "YYYY-MM-DD" }, language: { type: "string", enum: ["en", "ar"] } },
  },
  async run(session, input: any) {
    const { app } = session;
    const patch: Record<string, unknown> = {};
    if (input.name) patch.name = input.name;
    if (input.language) patch.language = input.language;
    if (Object.keys(patch).length) {
      const [row] = await app.db.update(customers).set(patch).where(eq(customers.id, session.customer.id)).returning();
      session.customer = row;
    }
    // A customer who gave a real phone number is saved in Odoo too. Web chat guests are saved when they order.
    if (session.customer.odooPartnerId || isPhoneKey(session.customer.phoneE164)) {
      const partnerId = await session.ensurePartner();
      await updatePartner(app.odoo, partnerId, { name: input.name, email: input.email, birthday: input.birthday, lang: input.language });
    }
    return { saved: Object.keys(input) };
  },
};

export const handoverTool: ToolDef = {
  name: "handover_to_human",
  description:
    "Passes the conversation to a human team member and alerts staff. Use it for complaints, damaged or wrong orders, refunds, custom design requests, bulk or corporate orders, payment problems, when the customer asks for a person, or when you could not help after two replies. After calling it, tell the customer a team member will reply shortly.",
  schema: z.object({
    reason: z.string().min(3).max(300),
    category: z.enum(HANDOVER_CATEGORIES).catch("other"),
    summary: z.string().max(600).optional().default(""),
  }),
  jsonSchema: {
    type: "object",
    properties: {
      reason: { type: "string" },
      category: { type: "string", enum: [...HANDOVER_CATEGORIES] },
      summary: { type: "string", description: "Two or three lines for the staff member: what the customer wants and what was already said" },
    },
    required: ["reason", "category"],
  },
  async run(session, input: any) {
    await createHandover(session.app, session.conversation, session.customer, { reason: input.reason, category: input.category, summary: input.summary || input.reason });
    session.handedOver = true;
    session.state.pending = null;
    return { ok: true, staff_alerted: true };
  },
};

export const OBSTACLE_REASONS = ["price", "out_of_stock", "delivery_not_available", "delivery_time", "wants_to_think", "comparing", "product_not_found", "payment_method", "not_interested", "other"] as const;

export const recordObstacleTool: ToolDef = {
  name: "record_purchase_obstacle",
  description:
    "Logs why a customer did not buy. Set confirmed to true only when the customer said the reason in their own words. Use false for your own reading of the situation.",
  schema: z.object({
    reason: z.enum(OBSTACLE_REASONS).catch("other"),
    confirmed: z.boolean(),
    product_ids: z.array(z.coerce.number().int().positive()).optional().default([]),
  }),
  jsonSchema: {
    type: "object",
    properties: { reason: { type: "string", enum: [...OBSTACLE_REASONS] }, confirmed: { type: "boolean" }, product_ids: { type: "array", items: { type: "integer" } } },
    required: ["reason", "confirmed"],
  },
  async run(session, input: any) {
    await session.app.db.insert(obstacles).values({ conversationId: session.conversation.id, reason: input.reason, confirmed: input.confirmed, productIds: input.product_ids });
    return { logged: true };
  },
};
