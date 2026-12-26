/** Customers, conversations and messages in the app database, plus the view mappers the API uses. */
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type {
  Channel,
  ConversationListItem,
  HandoverView,
  Lang,
  MessageSender,
  MessageType,
  MessageView,
  ProductCardView,
  Sentiment,
  ToolCallView,
} from "@vyro/core";
import { conversations, customers, events, handovers, messages, toolCalls, users } from "@vyro/db";
import { findPartnerByPhone } from "@vyro/odoo";
import { emitAdmin, type App } from "../context.js";
import { absoluteMedia } from "./catalog.js";

export type CustomerRow = typeof customers.$inferSelect;
export type ConversationRow = typeof conversations.$inferSelect;
export type MessageRow = typeof messages.$inferSelect;

export const isPhoneKey = (key: string) => key.startsWith("+");

export async function ensureCustomer(
  app: App,
  key: string,
  info: { name?: string | null; lang?: Lang | null; isTest?: boolean } = {},
): Promise<CustomerRow> {
  const [existing] = await app.db.select().from(customers).where(eq(customers.phoneE164, key));
  if (existing) {
    const patch: Partial<CustomerRow> = { lastSeenAt: new Date() };
    if (!existing.name && info.name) patch.name = info.name;
    const [updated] = await app.db.update(customers).set(patch).where(eq(customers.id, existing.id)).returning();
    return updated;
  }
  let odooPartnerId: number | null = null;
  let name = info.name ?? null;
  let optIn = false;
  if (isPhoneKey(key)) {
    try {
      const partner = await findPartnerByPhone(app.odoo, key, app.cfg.DEFAULT_PHONE_REGION);
      if (partner) {
        odooPartnerId = partner.id;
        name = partner.name || name;
        optIn = partner.optIn;
      }
    } catch (err) {
      app.log.warn({ err: (err as Error).message }, "Odoo partner lookup failed, continuing without it");
    }
  }
  const [created] = await app.db
    .insert(customers)
    .values({ phoneE164: key, name, language: info.lang ?? null, odooPartnerId, optIn, isTest: info.isTest ?? false, lastSeenAt: new Date() })
    .onConflictDoNothing({ target: customers.phoneE164 })
    .returning();
  if (created) return created;
  const [row] = await app.db.select().from(customers).where(eq(customers.phoneE164, key));
  return row;
}

const SESSION_GAP_MS = 12 * 3600_000;

export async function ensureConversation(app: App, customer: CustomerRow, channel: Channel, address: string): Promise<ConversationRow> {
  const [existing] = await app.db
    .select()
    .from(conversations)
    .where(and(eq(conversations.customerId, customer.id), eq(conversations.channel, channel)))
    .orderBy(desc(conversations.createdAt))
    .limit(1);
  if (existing) {
    const stale = !existing.lastMessageAt || Date.now() - existing.lastMessageAt.getTime() > SESSION_GAP_MS;
    const patch: Partial<ConversationRow> = {};
    if (existing.address !== address && address) patch.address = address;
    if (existing.status === "resolved") patch.status = "open";
    if (stale) await recordEvent(app, existing.id, "conversation_started", { channel, returning: true });
    if (Object.keys(patch).length === 0) return existing;
    const [updated] = await app.db.update(conversations).set(patch).where(eq(conversations.id, existing.id)).returning();
    return updated;
  }
  const [created] = await app.db.insert(conversations).values({ customerId: customer.id, channel, address }).returning();
  await recordEvent(app, created.id, "conversation_started", { channel, returning: false });
  return created;
}

export async function recordEvent(app: App, conversationId: string | null, type: string, data: Record<string, unknown> = {}): Promise<void> {
  await app.db.insert(events).values({ conversationId, type, dataJson: data });
}

export interface NewMessage {
  conversationId: string;
  direction: "in" | "out";
  sender: MessageSender;
  senderUserId?: string | null;
  type?: MessageType;
  text?: string | null;
  mediaUrl?: string | null;
  transcript?: string | null;
  waMessageId?: string | null;
  meta?: Record<string, unknown>;
  intent?: string | null;
  sentiment?: Sentiment | null;
  latencyMs?: number | null;
  tokensIn?: number | null;
  tokensOut?: number | null;
}

export async function saveMessage(app: App, m: NewMessage): Promise<MessageRow> {
  const [row] = await app.db
    .insert(messages)
    .values({
      conversationId: m.conversationId,
      direction: m.direction,
      sender: m.sender,
      senderUserId: m.senderUserId ?? null,
      type: m.type ?? "text",
      text: m.text ?? null,
      mediaUrl: m.mediaUrl ?? null,
      transcript: m.transcript ?? null,
      waMessageId: m.waMessageId ?? null,
      metaJson: m.meta ?? {},
      intent: m.intent ?? null,
      sentiment: m.sentiment ?? null,
      latencyMs: m.latencyMs ?? null,
      tokensIn: m.tokensIn ?? null,
      tokensOut: m.tokensOut ?? null,
    })
    .returning();
  const [conv] = await app.db
    .update(conversations)
    .set({
      lastMessageAt: row.createdAt,
      unread: m.direction === "in" ? sql`${conversations.unread} + 1` : conversations.unread,
      messagesSinceSummary: sql`${conversations.messagesSinceSummary} + 1`,
    })
    .where(eq(conversations.id, m.conversationId))
    .returning();
  emitAdmin(app, "message:new", { conversationId: m.conversationId, message: toMessageView(app, row) });
  if (conv) emitAdmin(app, "conversation:updated", { conversation: await conversationListItem(app, conv.id) });
  return row;
}

export function toMessageView(app: App, row: MessageRow, calls: ToolCallView[] = [], senderName?: string | null): MessageView {
  const meta = row.metaJson as { product?: ProductCardView; corrected?: boolean };
  const product = meta.product ? { ...meta.product, imageUrl: absoluteMedia(app, meta.product.imageUrl) } : null;
  return {
    id: row.id,
    conversationId: row.conversationId,
    direction: row.direction,
    sender: row.sender,
    senderName: senderName ?? null,
    type: row.type,
    text: row.text,
    mediaUrl: absoluteMedia(app, row.mediaUrl),
    transcript: row.transcript,
    product,
    createdAt: row.createdAt.toISOString(),
    latencyMs: row.latencyMs,
    tokensIn: row.tokensIn,
    tokensOut: row.tokensOut,
    intent: row.intent,
    sentiment: row.sentiment,
    toolCalls: calls,
    corrected: Boolean(meta.corrected),
  };
}

export function displayPhone(key: string): string {
  return isPhoneKey(key) ? key : "Web chat visitor";
}

export async function conversationListItem(app: App, conversationId: string): Promise<ConversationListItem> {
  const [item] = await conversationListItems(app, [conversationId]);
  return item;
}

export async function conversationListItems(app: App, ids: string[]): Promise<ConversationListItem[]> {
  if (ids.length === 0) return [];
  const rows = await app.db
    .select({ c: conversations, cust: customers, assigned: users.name })
    .from(conversations)
    .innerJoin(customers, eq(customers.id, conversations.customerId))
    .leftJoin(users, eq(users.id, conversations.assignedUserId))
    .where(inArray(conversations.id, ids));
  const last = await app.db.execute<{ conversation_id: string; text: string | null; type: string; sender: MessageSender }>(sql`
    select distinct on (conversation_id) conversation_id, text, type, sender
    from messages where conversation_id in (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)})
    order by conversation_id, created_at desc`);
  const lastMap = new Map(last.rows.map((r) => [r.conversation_id, r]));
  const open = await app.db
    .select({ conversationId: handovers.conversationId })
    .from(handovers)
    .where(and(inArray(handovers.conversationId, ids), sql`${handovers.resolvedAt} is null`));
  const needs = new Set(open.map((o) => o.conversationId));
  const items = rows.map(({ c, cust, assigned }) => {
    const l = lastMap.get(c.id);
    return {
      id: c.id,
      customerId: cust.id,
      customerName: cust.name,
      customerPhone: displayPhone(cust.phoneE164),
      channel: c.channel,
      mode: c.mode,
      status: c.status,
      needsHuman: c.status === "open" && (needs.has(c.id) || c.mode === "human"),
      lastMessageText: l ? l.text ?? (l.type === "image" ? "Photo" : l.type === "audio" ? "Voice note" : l.type === "location" ? "Location" : null) : null,
      lastMessageAt: c.lastMessageAt?.toISOString() ?? null,
      lastSender: l?.sender ?? null,
      unread: c.unread,
      assignedUserName: assigned ?? null,
    } satisfies ConversationListItem;
  });
  return ids.map((id) => items.find((i) => i.id === id)).filter((i): i is ConversationListItem => Boolean(i));
}

export async function handoverViews(app: App, where: ReturnType<typeof sql>): Promise<HandoverView[]> {
  const rows = await app.db
    .select({ h: handovers, cust: customers, resolver: users.name })
    .from(handovers)
    .innerJoin(conversations, eq(conversations.id, handovers.conversationId))
    .innerJoin(customers, eq(customers.id, conversations.customerId))
    .leftJoin(users, eq(users.id, handovers.resolvedBy))
    .where(where)
    .orderBy(desc(handovers.createdAt))
    .limit(100);
  return rows.map(({ h, cust, resolver }) => ({
    id: h.id,
    conversationId: h.conversationId,
    reason: h.reason,
    category: h.category,
    summary: h.summary,
    createdAt: h.createdAt.toISOString(),
    resolvedAt: h.resolvedAt?.toISOString() ?? null,
    resolvedByName: resolver ?? null,
    customerName: cust.name,
    customerPhone: displayPhone(cust.phoneE164),
  }));
}

export async function toolCallsFor(app: App, messageIds: string[]): Promise<Map<string, ToolCallView[]>> {
  const map = new Map<string, ToolCallView[]>();
  if (messageIds.length === 0) return map;
  const rows = await app.db.select().from(toolCalls).where(inArray(toolCalls.messageId, messageIds)).orderBy(toolCalls.createdAt);
  for (const r of rows) {
    const list = map.get(r.messageId!) ?? [];
    list.push({ id: r.id, tool: r.tool, input: r.inputJson, output: r.outputJson, ok: r.ok, ms: r.ms });
    map.set(r.messageId!, list);
  }
  return map;
}

export async function recentMessages(app: App, conversationId: string, limit = 30): Promise<MessageRow[]> {
  const rows = await app.db.select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(desc(messages.createdAt)).limit(limit);
  return rows.reverse();
}

export async function setConversationState(app: App, conversationId: string, state: Record<string, unknown>): Promise<void> {
  await app.db.update(conversations).set({ stateJson: state }).where(eq(conversations.id, conversationId));
}
