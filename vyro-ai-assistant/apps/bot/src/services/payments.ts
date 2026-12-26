/** Watches the orders the assistant created. When Odoo shows one as paid, the customer gets a confirmation in the chat. */
import { and, eq, gte, isNull } from "drizzle-orm";
import type { Lang } from "@vyro/core";
import { botOrders, conversations, customers } from "@vyro/db";
import { orderStates } from "@vyro/odoo";
import { phrase } from "../agent/local/nlg.js";
import type { App } from "../context.js";
import { sendReplies } from "../pipeline/outbound.js";
import { recordEvent } from "./store.js";

export async function checkOrderPayments(app: App): Promise<number> {
  const since = new Date(Date.now() - 14 * 86400_000);
  const open = await app.db.select().from(botOrders).where(and(isNull(botOrders.paidAt), gte(botOrders.createdAt, since)));
  if (open.length === 0) return 0;
  const states = await orderStates(app.odoo, open.map((o) => o.odooOrderId));
  let paid = 0;
  for (const order of open) {
    const st = states.get(order.odooOrderId);
    if (!st) continue;
    if (st.state === "cancel") {
      await app.db.update(botOrders).set({ state: "cancel" }).where(eq(botOrders.id, order.id));
      continue;
    }
    if (!st.paid) continue;
    paid++;
    await app.db.update(botOrders).set({ state: st.state, paidAt: new Date() }).where(eq(botOrders.id, order.id));
    await recordEvent(app, order.conversationId, "order_paid", { order: order.name, total: order.amountTotal });
    if (!order.conversationId) continue;
    try {
      const [conv] = await app.db.select().from(conversations).where(eq(conversations.id, order.conversationId));
      if (!conv) continue;
      const [customer] = await app.db.select().from(customers).where(eq(customers.id, conv.customerId));
      const lang = (customer?.language ?? "en") as Lang;
      await sendReplies(app, conv, [{ type: "text", text: phrase(lang, "paid", { order: order.name }) }], { sender: "bot", intent: "order_paid", instant: true });
    } catch (err) {
      app.log.warn({ err: (err as Error).message }, "Could not send the payment confirmation");
    }
  }
  return paid;
}
