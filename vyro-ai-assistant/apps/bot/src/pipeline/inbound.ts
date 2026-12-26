/**
 * Inbound pipeline (spec section 7.1): normalise, opt-out check, human-mode check, debounce,
 * one turn at a time per customer, run the agent, send the reply, log everything.
 */
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { and, eq, gte, isNotNull, sql } from "drizzle-orm";
import { detectLanguage, type Lang } from "@vyro/core";
import { conversations, customers, messages } from "@vyro/db";
import { updatePartner } from "@vyro/odoo";
import { Debouncer } from "./debounce.js";
import { runAgent } from "../agent/agent.js";
import { phrase } from "../agent/local/nlg.js";
import { isOptOut } from "../agent/local/nlu.js";
import { loadState, type TurnInput } from "../agent/types.js";
import type { InboundMessage } from "../channels/types.js";
import type { App } from "../context.js";
import { mediaDir } from "../services/catalog.js";
import { createHandover } from "../services/handover.js";
import { getLanguages } from "../services/settings.js";
import { transcribe } from "../services/stt.js";
import { maybeSummarize } from "../services/summary.js";
import { ensureConversation, ensureCustomer, recentMessages, recordEvent, saveMessage, setConversationState, type MessageRow } from "../services/store.js";
import { describeImage } from "../services/vision.js";
import { sendReplies } from "./outbound.js";

const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 10 * 60_000;

interface BatchItem {
  row: MessageRow;
  text: string;
  hasImage: boolean;
  imageDescription: string | null;
  image: { base64: string; mime: string } | null;
  hasAudio: boolean;
  audioFailed: boolean;
  quotedText: string | null;
  externalId: string | null;
  langHint: Lang | null;
  receivedAt: number;
}

const buffers = new Debouncer<{ app: App; customerId: string; item: BatchItem }>((conversationId, entries) => {
  const { app, customerId } = entries[0];
  void enqueue(customerId, () => processTurn(app, conversationId, entries.map((e) => e.item)));
});
const queues = new Map<string, Promise<void>>();
const idle = new Set<() => void>();

function extFor(mime: string): string {
  if (mime.includes("png")) return "png";
  if (mime.includes("webp")) return "webp";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("webm")) return "webm";
  if (mime.includes("mp4") || mime.includes("m4a") || mime.includes("aac")) return "m4a";
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  if (mime.includes("wav")) return "wav";
  return "jpg";
}

function storeMedia(app: App, media: { buffer: Buffer; mime: string }): string {
  const dir = resolve(mediaDir(app), "inbound");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const file = `${randomUUID()}.${extFor(media.mime)}`;
  writeFileSync(resolve(dir, file), media.buffer);
  return `/media/inbound/${file}`;
}

/** Runs tasks for one customer strictly one after another. */
function enqueue(key: string, task: () => Promise<void>): Promise<void> {
  const prev = queues.get(key) ?? Promise.resolve();
  const next = prev.then(task, task).finally(() => {
    if (queues.get(key) === next) {
      queues.delete(key);
      if (queues.size === 0 && buffers.size === 0) for (const done of [...idle]) done();
    }
  });
  queues.set(key, next);
  return next;
}

/** Resolves when nothing is buffered or being processed. Used by the eval runner and tests. */
export function whenIdle(): Promise<void> {
  if (queues.size === 0 && buffers.size === 0) return Promise.resolve();
  return new Promise((done) => {
    const fn = () => {
      idle.delete(fn);
      done();
    };
    idle.add(fn);
  });
}

export interface InboundResult {
  conversationId: string;
  customerId: string;
  messageId: string;
  /** False when the message was stored but the AI does not answer (human mode, opt-out). */
  willReply: boolean;
}

export async function handleInbound(app: App, msg: InboundMessage, opts: { isTest?: boolean } = {}): Promise<InboundResult> {
  const receivedAt = Date.now();
  const customer = await ensureCustomer(app, msg.customerKey, { name: msg.name, lang: msg.lang ?? null, isTest: opts.isTest });
  const conversation = await ensureConversation(app, customer, msg.channel, msg.address);

  let mediaUrl: string | null = null;
  let transcript: string | null = null;
  let imageDescription: string | null = null;
  let audioFailed = false;
  if (msg.media) mediaUrl = storeMedia(app, msg.media);
  if (msg.type === "audio") {
    transcript = msg.transcript?.trim() || (msg.media ? await transcribe(app, msg.media.buffer, msg.media.mime) : null);
    audioFailed = !transcript;
  }
  if (msg.type === "image") imageDescription = msg.imageDescription?.trim() || (msg.media ? await describeImage(app, msg.media.buffer, msg.media.mime) : null);

  const label = msg.location?.label?.trim();
  const text = msg.type === "location" ? `[location] ${label ?? ""}`.trim() : (msg.text ?? "").trim();
  const row = await saveMessage(app, {
    conversationId: conversation.id,
    direction: "in",
    sender: "customer",
    type: msg.type,
    text: msg.type === "location" ? label ?? null : text || null,
    mediaUrl,
    transcript,
    waMessageId: msg.externalId ?? null,
    meta: { ...(msg.quotedText ? { quotedText: msg.quotedText } : {}), ...(msg.location ? { location: msg.location } : {}), ...(imageDescription ? { imageDescription } : {}) },
  });
  const result: InboundResult = { conversationId: conversation.id, customerId: customer.id, messageId: row.id, willReply: false };
  const effective = msg.type === "audio" ? transcript ?? "" : text;

  // Step 3: opt-out keywords turn off automated marketing. The customer can still write to us later.
  if (effective && isOptOut(effective)) {
    await app.db.update(customers).set({ optIn: false, optedOutAt: new Date() }).where(eq(customers.id, customer.id));
    if (customer.odooPartnerId) await updatePartner(app.odoo, customer.odooPartnerId, { optIn: false }).catch((err) => app.log.warn({ err: (err as Error).message }, "Could not store the opt-out in Odoo"));
    await recordEvent(app, conversation.id, "opt_out", {});
    const lang = (detectLanguage(effective) ?? customer.language ?? "en") as Lang;
    await sendReplies(app, conversation, [{ type: "text", text: phrase(lang, "optedOut") }], { sender: "bot", intent: "opt_out", sentiment: "neutral", latencyMs: Date.now() - receivedAt });
    await markRead(app, conversation.channel, conversation.address, [msg.externalId ?? null]);
    return result;
  }

  // Step 4: in human mode the AI stays quiet. The dashboard already got the message through saveMessage.
  if (conversation.mode === "human") return result;

  // Step 5: debounce. More messages inside the window are answered together.
  const item: BatchItem = {
    row,
    text: effective,
    hasImage: msg.type === "image",
    imageDescription,
    image: msg.type === "image" && msg.media ? { base64: msg.media.buffer.toString("base64"), mime: msg.media.mime } : null,
    hasAudio: msg.type === "audio",
    audioFailed,
    quotedText: msg.quotedText ?? null,
    externalId: msg.externalId ?? null,
    langHint: msg.lang ?? null,
    receivedAt,
  };
  buffers.push(conversation.id, { app, customerId: customer.id, item }, app.runtime.debounceMs);
  result.willReply = true;
  return result;
}

async function markRead(app: App, channelName: string, address: string, ids: (string | null)[]): Promise<void> {
  const channel = app.channels.get(channelName);
  const list = ids.filter((i): i is string => Boolean(i));
  if (channel?.markRead && list.length) await channel.markRead(address, list).catch(() => undefined);
}

async function pickLanguage(app: App, text: string, hint: Lang | null, stateLang: Lang | null, customerLang: Lang | null): Promise<Lang> {
  const enabled = await getLanguages(app);
  const wanted = detectLanguage(text) ?? stateLang ?? hint ?? customerLang ?? enabled[0] ?? "en";
  return enabled.includes(wanted) ? wanted : enabled[0] ?? "en";
}

/** Six hours without a message count as a new visit. */
const RETURN_GAP_MS = 6 * 3600_000;

async function processTurn(app: App, conversationId: string, items: BatchItem[]): Promise<void> {
  const started = items[items.length - 1].receivedAt;
  const [conversation] = await app.db.select().from(conversations).where(eq(conversations.id, conversationId));
  if (!conversation || conversation.mode === "human") return;
  const [customer] = await app.db.select().from(customers).where(eq(customers.id, conversation.customerId));
  if (!customer) return;
  const state = loadState(conversation.stateJson);
  const joined = items.map((i) => i.text).filter(Boolean).join("\n");
  const lang = await pickLanguage(app, joined, items.find((i) => i.langHint)?.langHint ?? null, state.lang, customer.language);
  const externalIds = items.map((i) => i.externalId);

  try {
    // Guardrail (spec 7.6): at most 20 AI replies per 10 minutes for one customer. Over the limit: pause and alert staff.
    const [{ count }] = await app.db
      .select({ count: sql<number>`count(*)::int` })
      .from(messages)
      .where(and(eq(messages.conversationId, conversationId), eq(messages.sender, "bot"), isNotNull(messages.latencyMs), gte(messages.createdAt, new Date(Date.now() - RATE_WINDOW_MS))));
    if (count >= RATE_LIMIT) {
      await sendReplies(app, conversation, [{ type: "text", text: phrase(lang, "rateLimited") }], { sender: "bot", intent: "rate_limited", sentiment: "neutral" });
      await createHandover(app, conversation, customer, { reason: "Rate limit reached: more than 20 assistant replies in 10 minutes", category: "other", summary: `Last message: "${joined.slice(0, 200)}"` });
      await markRead(app, conversation.channel, conversation.address, externalIds);
      return;
    }

    const currentIds = new Set(items.map((i) => i.row.id));
    const history = (await recentMessages(app, conversationId, 30 + items.length)).filter((m) => !currentIds.has(m.id));
    // After a long silence the half finished question from last time is dropped. The cart is kept and offered again.
    const previous = history[history.length - 1];
    if (previous && started - previous.createdAt.getTime() > RETURN_GAP_MS) {
      state.pending = null;
      state.stage = "idle";
      state.lastShown = [];
      state.focus = null;
      state.failures = 0;
      state.greeted = false;
      state.resumed = true;
    }
    const input: TurnInput = {
      text: joined,
      hasImage: items.some((i) => i.hasImage),
      imageDescription: items.map((i) => i.imageDescription).filter(Boolean).join(". ") || null,
      hasAudio: items.some((i) => i.hasAudio),
      audioFailed: items.some((i) => i.audioFailed),
      quotedText: items.find((i) => i.quotedText)?.quotedText ?? null,
    };
    const image = items.find((i) => i.image)?.image ?? null;
    const result = await runAgent({ app, conversation, customer, state, input, history, lang }, image);

    state.lang = lang;
    await setConversationState(app, conversationId, state as unknown as Record<string, unknown>);
    if (customer.language !== lang) await app.db.update(customers).set({ language: lang }).where(eq(customers.id, customer.id));
    // A handover inside the turn switched the mode. Reload so the row we send with is current.
    const [fresh] = await app.db.select().from(conversations).where(eq(conversations.id, conversationId));

    await sendReplies(app, fresh ?? conversation, result.replies, {
      sender: "bot",
      intent: result.intent,
      sentiment: result.sentiment,
      latencyMs: Date.now() - started,
      tokensIn: result.tokensIn,
      tokensOut: result.tokensOut,
      toolCalls: result.toolCalls,
      extraMeta: { provider: result.provider },
    });
    // The inbound rows of this turn carry the detected intent and sentiment for analytics.
    for (const i of items) await app.db.update(messages).set({ intent: result.intent, sentiment: result.sentiment }).where(eq(messages.id, i.row.id));
    await markRead(app, conversation.channel, conversation.address, externalIds);
    void maybeSummarize(app, conversationId);
  } catch (err) {
    // Graceful failure: never an error to the customer. Hand over and say a team member will reply.
    app.log.error({ err: (err as Error).message, stack: (err as Error).stack }, "Turn failed");
    try {
      await createHandover(app, conversation, customer, { reason: "The assistant hit a technical problem", category: "technical", summary: `Customer wrote: "${joined.slice(0, 280)}"` });
      const [fresh] = await app.db.select().from(conversations).where(eq(conversations.id, conversationId));
      await sendReplies(app, fresh ?? conversation, [{ type: "text", text: phrase(lang, "handoverTech") }], { sender: "bot", intent: "handover_technical", sentiment: "neutral", latencyMs: Date.now() - started });
    } catch (inner) {
      app.log.error({ err: (inner as Error).message }, "Could not send the fallback reply");
    }
  }
}
