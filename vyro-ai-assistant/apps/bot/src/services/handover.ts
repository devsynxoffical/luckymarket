import { and, eq, isNull, sql } from "drizzle-orm";
import { normalizePhone, phoneToJid } from "@vyro/core";
import { conversations, handovers } from "@vyro/db";
import { emitAdmin, type App } from "../context.js";
import { getStaffAlertNumber } from "./settings.js";
import { conversationListItem, displayPhone, handoverViews, recordEvent, type ConversationRow, type CustomerRow } from "./store.js";

export const HANDOVER_CATEGORIES = ["complaint", "damaged_or_wrong_order", "refund", "custom_design", "bulk_order", "payment_problem", "asked_for_human", "could_not_help", "technical", "other"] as const;
export type HandoverCategory = (typeof HANDOVER_CATEGORIES)[number];

/**
 * Switches the conversation to human mode, records the handover and alerts staff
 * in the dashboard and on WhatsApp (when the staff alert number is set and WhatsApp is connected).
 */
export async function createHandover(
  app: App,
  conversation: ConversationRow,
  customer: CustomerRow,
  input: { reason: string; category: string; summary: string },
): Promise<string> {
  const [open] = await app.db
    .select()
    .from(handovers)
    .where(and(eq(handovers.conversationId, conversation.id), isNull(handovers.resolvedAt)))
    .limit(1);
  await app.db.update(conversations).set({ mode: "human", status: "open" }).where(eq(conversations.id, conversation.id));
  if (open) return open.id;

  const [row] = await app.db
    .insert(handovers)
    .values({ conversationId: conversation.id, reason: input.reason, category: input.category, summary: input.summary })
    .returning();
  await recordEvent(app, conversation.id, "handover", { category: input.category, reason: input.reason });
  const [view] = await handoverViews(app, sql`${handovers.id} = ${row.id}`);
  if (view) emitAdmin(app, "handover:new", { handover: view });
  emitAdmin(app, "conversation:updated", { conversation: await conversationListItem(app, conversation.id) });

  // WhatsApp alert to the staff number. Best effort: the dashboard alert above is the reliable path.
  try {
    const number = normalizePhone(await getStaffAlertNumber(app), app.cfg.DEFAULT_PHONE_REGION);
    const wa = app.channels.get("whatsapp");
    if (number && wa?.isReady(phoneToJid(number))) {
      const who = `${customer.name ?? "Customer"} (${displayPhone(customer.phoneE164)})`;
      const text = `Handover needed: ${input.category.replace(/_/g, " ")}\n${who}\n${input.summary}\n${app.cfg.APP_BASE_URL}/inbox?c=${conversation.id}`;
      await wa.send(phoneToJid(number), { type: "text", text }, { messageId: row.id, createdAt: new Date().toISOString(), sender: "system" });
    }
  } catch (err) {
    app.log.warn({ err: (err as Error).message }, "Staff WhatsApp alert failed");
  }
  return row.id;
}
