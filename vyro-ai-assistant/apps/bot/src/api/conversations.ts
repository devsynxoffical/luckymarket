/** Inbox routes: list, detail, takeover, return to the assistant, staff messages, corrections. */
import { existsSync } from "node:fs";
import { Router } from "express";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { detectLanguage, formatMoney, type ConversationDetail, type CustomerCard, type FaqEntry, type Lang } from "@vyro/core";
import { conversations, customers, faq, handovers, messages, users } from "@vyro/db";
import { getPartner, partnerOrders } from "@vyro/odoo";
import { emitAdmin, type App } from "../context.js";
import { sendReplies } from "../pipeline/outbound.js";
import { absoluteMedia, getProduct, productImagePath } from "../services/catalog.js";
import { conversationListItem, conversationListItems, displayPhone, handoverViews, saveMessage, toMessageView, toolCallsFor, type ConversationRow } from "../services/store.js";
import { audit, h, HttpError, idParam, parse } from "./http.js";

async function loadConversation(app: App, id: string): Promise<ConversationRow> {
  const [row] = await app.db.select().from(conversations).where(eq(conversations.id, id));
  if (!row) throw new HttpError(404, "Conversation not found");
  return row;
}

async function staffName(app: App, userId: string | null | undefined): Promise<string> {
  if (!userId) return "Staff";
  const [u] = await app.db.select({ name: users.name }).from(users).where(eq(users.id, userId));
  return u?.name ?? "Staff";
}

async function resolveHandovers(app: App, conversationId: string, userId: string | null): Promise<void> {
  await app.db.update(handovers).set({ resolvedAt: new Date(), resolvedBy: userId }).where(and(eq(handovers.conversationId, conversationId), isNull(handovers.resolvedAt)));
}

/** A small grey line in the chat timeline of the dashboard. Customers never see it. */
async function systemNote(app: App, conversationId: string, text: string): Promise<void> {
  await saveMessage(app, { conversationId, direction: "out", sender: "system", type: "system", text });
}

async function publish(app: App, id: string) {
  const item = await conversationListItem(app, id);
  emitAdmin(app, "conversation:updated", { conversation: item });
  return item;
}

async function customerCard(app: App, customerId: string): Promise<CustomerCard> {
  const [c] = await app.db.select().from(customers).where(eq(customers.id, customerId));
  if (!c) throw new HttpError(404, "Customer not found");
  let birthday: string | null = null;
  let email: string | null = null;
  let pastOrders: CustomerCard["pastOrders"] = [];
  if (c.odooPartnerId) {
    try {
      const partner = await getPartner(app.odoo, c.odooPartnerId);
      birthday = partner?.birthday ?? null;
      email = partner?.email ?? null;
      const orders = await partnerOrders(app.odoo, c.odooPartnerId, 8);
      pastOrders = orders.map((o) => ({ name: o.name, date: o.date, total: o.total, state: o.state }));
    } catch (err) {
      app.log.warn({ err: (err as Error).message }, "Could not load the Odoo customer card");
    }
  }
  return {
    id: c.id,
    name: c.name,
    phone: displayPhone(c.phoneE164),
    language: c.language,
    optIn: c.optIn,
    optedOutAt: c.optedOutAt?.toISOString() ?? null,
    tags: c.tags,
    odooPartnerId: c.odooPartnerId,
    birthday,
    email,
    returning: pastOrders.some((o) => o.state !== "draft" && o.state !== "cancel"),
    pastOrders,
    createdAt: c.createdAt.toISOString(),
  };
}

export function conversationRoutes(app: App): Router {
  const r = Router();

  r.get(
    "/conversations",
    h(async (req) => {
      const filter = String(req.query.filter ?? "all");
      const q = String(req.query.q ?? "").trim().slice(0, 80);
      const conds = [sql`true`];
      if (filter === "closed") conds.push(sql`c.status = 'resolved'`);
      if (filter === "bot") conds.push(sql`c.status = 'open' and c.mode = 'bot'`);
      if (filter === "needs_human") conds.push(sql`c.status = 'open' and (c.mode = 'human' or exists (select 1 from handovers h where h.conversation_id = c.id and h.resolved_at is null))`);
      if (q) {
        const like = `%${q}%`;
        conds.push(sql`(cu.name ilike ${like} or cu.phone_e164 ilike ${like} or exists (select 1 from messages m where m.conversation_id = c.id and m.text ilike ${like}))`);
      }
      const found = await app.db.execute<{ id: string }>(sql`
        select c.id from conversations c join customers cu on cu.id = c.customer_id
        where ${sql.join(conds, sql` and `)} and c.last_message_at is not null
        order by c.last_message_at desc limit 200`);
      return conversationListItems(app, found.rows.map((x) => x.id));
    }),
  );

  r.get(
    "/conversations/:id",
    h(async (req) => {
      const conv = await loadConversation(app, idParam(req));
      if (conv.unread > 0) await app.db.update(conversations).set({ unread: 0 }).where(eq(conversations.id, conv.id));
      const rows = (await app.db.select().from(messages).where(eq(messages.conversationId, conv.id)).orderBy(desc(messages.createdAt)).limit(400)).reverse();
      const calls = await toolCallsFor(app, rows.map((m) => m.id));
      const staffIds = [...new Set(rows.map((m) => m.senderUserId).filter((x): x is string => Boolean(x)))];
      const names = new Map((staffIds.length ? await app.db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, staffIds)) : []).map((u) => [u.id, u.name]));
      const item = conv.unread > 0 ? await publish(app, conv.id) : await conversationListItem(app, conv.id);
      const detail: ConversationDetail = {
        conversation: { ...item, summary: conv.summary },
        customer: await customerCard(app, conv.customerId),
        messages: rows.map((m) => toMessageView(app, m, calls.get(m.id) ?? [], m.senderUserId ? names.get(m.senderUserId) ?? null : null)),
        handovers: await handoverViews(app, sql`${handovers.conversationId} = ${conv.id}`),
      };
      return detail;
    }),
  );

  r.post(
    "/conversations/:id/takeover",
    h(async (req) => {
      const conv = await loadConversation(app, idParam(req));
      await app.db.update(conversations).set({ mode: "human", status: "open", assignedUserId: req.staff?.id ?? null }).where(eq(conversations.id, conv.id));
      if (conv.mode !== "human" || conv.assignedUserId !== (req.staff?.id ?? null)) await systemNote(app, conv.id, `${await staffName(app, req.staff?.id)} took over the chat. The assistant is paused.`);
      await audit(app, req, "conversation.takeover", conv.id);
      return publish(app, conv.id);
    }),
  );

  r.post(
    "/conversations/:id/return-to-bot",
    h(async (req) => {
      const conv = await loadConversation(app, idParam(req));
      // The assistant starts fresh on the next message: a half finished question from before the handover is dropped.
      const state = { ...(conv.stateJson as Record<string, unknown>), pending: null, failures: 0 };
      await app.db.update(conversations).set({ mode: "bot", status: "open", assignedUserId: null, stateJson: state }).where(eq(conversations.id, conv.id));
      await resolveHandovers(app, conv.id, req.staff?.id ?? null);
      await systemNote(app, conv.id, `${await staffName(app, req.staff?.id)} returned the chat to the assistant.`);
      await audit(app, req, "conversation.return_to_bot", conv.id);
      return publish(app, conv.id);
    }),
  );

  r.post(
    "/conversations/:id/resolve",
    h(async (req) => {
      const conv = await loadConversation(app, idParam(req));
      const state = { ...(conv.stateJson as Record<string, unknown>), pending: null, failures: 0 };
      await app.db.update(conversations).set({ status: "resolved", mode: "bot", assignedUserId: null, unread: 0, stateJson: state }).where(eq(conversations.id, conv.id));
      await resolveHandovers(app, conv.id, req.staff?.id ?? null);
      await systemNote(app, conv.id, `${await staffName(app, req.staff?.id)} marked the chat as resolved.`);
      await audit(app, req, "conversation.resolve", conv.id);
      return publish(app, conv.id);
    }),
  );

  r.post(
    "/conversations/:id/reopen",
    h(async (req) => {
      const conv = await loadConversation(app, idParam(req));
      await app.db.update(conversations).set({ status: "open" }).where(eq(conversations.id, conv.id));
      await audit(app, req, "conversation.reopen", conv.id);
      return publish(app, conv.id);
    }),
  );

  r.post(
    "/conversations/:id/messages",
    h(async (req) => {
      const { text } = parse(z.object({ text: z.string().trim().min(1).max(4000) }), req.body);
      let conv = await loadConversation(app, idParam(req));
      // Replying from the dashboard always pauses the assistant, so the two never answer at the same time.
      if (conv.mode !== "human" || conv.status !== "open" || conv.assignedUserId !== (req.staff?.id ?? null)) {
        await app.db.update(conversations).set({ mode: "human", status: "open", assignedUserId: req.staff?.id ?? conv.assignedUserId }).where(eq(conversations.id, conv.id));
        conv = await loadConversation(app, conv.id);
      }
      const rows = await sendReplies(app, conv, [{ type: "text", text }], { sender: "staff", senderUserId: req.staff?.id ?? null, instant: true });
      await audit(app, req, "conversation.message", conv.id, { length: text.length });
      await publish(app, conv.id);
      return toMessageView(app, rows[0], [], await staffName(app, req.staff?.id));
    }),
  );

  r.post(
    "/conversations/:id/product-card",
    h(async (req) => {
      const { productId } = parse(z.object({ productId: z.coerce.number().int().positive() }), req.body);
      let conv = await loadConversation(app, idParam(req));
      const p = await getProduct(app, productId);
      if (!p) throw new HttpError(404, "Product not found. Sync the catalog and try again.");
      if (conv.mode !== "human" || conv.status !== "open") {
        await app.db.update(conversations).set({ mode: "human", status: "open", assignedUserId: req.staff?.id ?? conv.assignedUserId }).where(eq(conversations.id, conv.id));
        conv = await loadConversation(app, conv.id);
      }
      const [customer] = await app.db.select().from(customers).where(eq(customers.id, conv.customerId));
      const lang: Lang = customer?.language ?? "en";
      const name = lang === "ar" && p.nameAr ? p.nameAr : p.name;
      const file = productImagePath(app, p.id);
      const caption = `${name}\n${formatMoney(p.price, app.cfg.CURRENCY, lang)}${p.url ? `\n${p.url}` : ""}`;
      const rows = await sendReplies(
        app,
        conv,
        [
          p.imageUrl
            ? { type: "image", filePath: existsSync(file) ? file : undefined, url: absoluteMedia(app, p.imageUrl)!, caption, product: { id: p.id, name: p.name, nameAr: p.nameAr, price: p.price, imageUrl: p.imageUrl, url: p.url } }
            : { type: "text", text: caption },
        ],
        { sender: "staff", senderUserId: req.staff?.id ?? null, instant: true },
      );
      await audit(app, req, "conversation.product_card", conv.id, { productId });
      await publish(app, conv.id);
      return toMessageView(app, rows[0], [], await staffName(app, req.staff?.id));
    }),
  );

  /** "Correct this answer": the fix goes to the answers library and the assistant uses it from the next message on. */
  r.post(
    "/messages/:id/correction",
    h(async (req) => {
      const body = parse(z.object({ answer: z.string().trim().min(2).max(2000), question: z.string().trim().max(500).optional() }), req.body);
      const [msg] = await app.db.select().from(messages).where(eq(messages.id, idParam(req)));
      if (!msg) throw new HttpError(404, "Message not found");
      let question = body.question;
      if (!question) {
        const [prev] = await app.db
          .select({ text: messages.text, transcript: messages.transcript })
          .from(messages)
          .where(and(eq(messages.conversationId, msg.conversationId), eq(messages.direction, "in"), sql`${messages.createdAt} <= ${msg.createdAt}`))
          .orderBy(desc(messages.createdAt))
          .limit(1);
        question = (prev?.text || prev?.transcript || "").slice(0, 500);
      }
      if (!question) throw new HttpError(400, "Type the customer question this answer belongs to.");
      const arabic = detectLanguage(body.answer) === "ar";
      const [row] = await app.db
        .insert(faq)
        .values({ question, answerEn: arabic ? "" : body.answer, answerAr: arabic ? body.answer : "", source: "correction", active: true })
        .returning();
      await app.db.update(messages).set({ metaJson: { ...(msg.metaJson as Record<string, unknown>), corrected: true } }).where(eq(messages.id, msg.id));
      await audit(app, req, "message.correction", msg.id, { faqId: row.id });
      const entry: FaqEntry = { id: row.id, question: row.question, answerEn: row.answerEn, answerAr: row.answerAr, source: row.source, active: row.active, createdAt: row.createdAt.toISOString() };
      return entry;
    }),
  );

  return r;
}
