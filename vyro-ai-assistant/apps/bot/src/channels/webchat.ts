/** Web chat channel: the test page talks to the same agent over socket.io (namespace /webchat). */
import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import type { Namespace, Socket } from "socket.io";
import { normalizePhone, type Lang, type WebchatOutbound } from "@vyro/core";
import { conversations, customers, messages } from "@vyro/db";
import type { App } from "../context.js";
import { handleInbound } from "../pipeline/inbound.js";
import { absoluteMedia } from "../services/catalog.js";
import type { MessageRow } from "../services/store.js";
import type { ChannelAdapter, InboundMessage, OutboundPayload } from "./types.js";

/** Test sessions staff opened from the dashboard. They may act as a known phone number and carry a draft instruction. */
export const testSessions = new Map<string, { phone: string | null; createdAt: number }>();

const room = (sessionId: string) => `s:${sessionId}`;
const SESSION_RE = /^[A-Za-z0-9_-]{8,64}$/;
const MAX_UPLOAD = 6 * 1024 * 1024;

export function customerKeyFor(sessionId: string): string {
  return testSessions.get(sessionId)?.phone ?? `webchat:${sessionId}`;
}

const keyCache = new Map<string, string>();

/**
 * Customer key of a web chat session. Test sessions opened for a known customer keep that customer
 * after a bot restart, because the key is read back from the stored conversation.
 */
export async function resolveCustomerKey(app: App, sessionId: string): Promise<string> {
  const test = testSessions.get(sessionId)?.phone;
  if (test) return test;
  const cached = keyCache.get(sessionId);
  if (cached) return cached;
  const [row] = await app.db
    .select({ key: customers.phoneE164 })
    .from(conversations)
    .innerJoin(customers, eq(customers.id, conversations.customerId))
    .where(and(eq(conversations.channel, "webchat"), eq(conversations.address, sessionId)))
    .orderBy(desc(conversations.createdAt))
    .limit(1);
  const key = row?.key ?? `webchat:${sessionId}`;
  if (row) keyCache.set(sessionId, key);
  return key;
}

function toOutbound(app: App, row: MessageRow): WebchatOutbound {
  const meta = row.metaJson as { product?: WebchatOutbound["product"] };
  return {
    id: row.id,
    sender: row.sender,
    type: row.type,
    text: row.type === "audio" && row.transcript ? row.transcript : row.text,
    mediaUrl: absoluteMedia(app, row.mediaUrl),
    product: meta.product ? { ...meta.product, imageUrl: absoluteMedia(app, meta.product.imageUrl ?? null) } : null,
    createdAt: row.createdAt.toISOString(),
  };
}

function parseDataUrl(dataUrl: unknown): { buffer: Buffer; mime: string } | null {
  if (typeof dataUrl !== "string") return null;
  const m = /^data:([\w/+.-]+(?:;codecs=[\w.,-]+)?);base64,(.+)$/s.exec(dataUrl);
  if (!m) return null;
  const buffer = Buffer.from(m[2], "base64");
  if (buffer.length === 0 || buffer.length > MAX_UPLOAD) return null;
  return { buffer, mime: m[1] };
}

export class WebchatChannel implements ChannelAdapter {
  readonly name = "webchat" as const;
  private nsp: Namespace | null = null;

  constructor(private readonly app: App) {}

  attach(nsp: Namespace): void {
    this.nsp = nsp;
    nsp.on("connection", (socket) => this.onConnection(socket));
  }

  isReady(): boolean {
    return true;
  }

  async send(address: string, payload: OutboundPayload, meta: { messageId: string; createdAt: string; sender: "bot" | "staff" | "system" }): Promise<{ externalId?: string }> {
    const out: WebchatOutbound = {
      id: meta.messageId,
      sender: meta.sender,
      type: payload.type === "image" ? (payload.product ? "product" : "image") : "text",
      text: payload.type === "image" ? payload.caption : payload.text,
      mediaUrl: payload.type === "image" ? payload.url : null,
      product: payload.type === "image" && payload.product ? { ...payload.product, imageUrl: absoluteMedia(this.app, payload.product.imageUrl) } : null,
      createdAt: meta.createdAt,
    };
    this.nsp?.to(room(address)).emit("message", out);
    return {};
  }

  async setTyping(address: string, on: boolean): Promise<void> {
    this.nsp?.to(room(address)).emit("typing", { on });
  }

  private async history(sessionId: string): Promise<WebchatOutbound[]> {
    const { app } = this;
    const [conv] = await app.db
      .select()
      .from(conversations)
      .where(and(eq(conversations.channel, "webchat"), eq(conversations.address, sessionId)))
      .orderBy(desc(conversations.createdAt))
      .limit(1);
    if (!conv) return [];
    const rows = await app.db.select().from(messages).where(eq(messages.conversationId, conv.id)).orderBy(desc(messages.createdAt)).limit(80);
    return rows.reverse().filter((r) => r.sender !== "system").map((r) => toOutbound(app, r));
  }

  private onConnection(socket: Socket): void {
    const { app } = this;
    const auth = (socket.handshake.auth ?? {}) as { sessionId?: string; lang?: string };
    const sessionId = typeof auth.sessionId === "string" && SESSION_RE.test(auth.sessionId) ? auth.sessionId : randomUUID();
    const lang: Lang | null = auth.lang === "ar" ? "ar" : auth.lang === "en" ? "en" : null;
    void socket.join(room(sessionId));
    socket.emit("session", { sessionId });
    this.history(sessionId)
      .then((items) => socket.emit("history", items))
      .catch((err) => app.log.warn({ err: (err as Error).message }, "Could not load web chat history"));

    let lastAt = 0;
    const inbound = async (partial: Pick<InboundMessage, "type" | "text" | "media" | "location" | "quotedText">, ack?: (res: { ok: boolean; id?: string; error?: string }) => void, clientLang?: unknown) => {
      // Light flood protection for the public page: at most one message every 300 ms per socket.
      const now = Date.now();
      if (now - lastAt < 300) return ack?.({ ok: false, error: "too_fast" });
      lastAt = now;
      try {
        const test = testSessions.get(sessionId);
        const res = await handleInbound(
          app,
          { channel: "webchat", address: sessionId, customerKey: await resolveCustomerKey(app, sessionId), ...partial, lang: clientLang === "ar" ? "ar" : clientLang === "en" ? "en" : lang },
          { isTest: Boolean(test) },
        );
        ack?.({ ok: true, id: res.messageId });
      } catch (err) {
        app.log.error({ err: (err as Error).message }, "Web chat inbound failed");
        ack?.({ ok: false, error: "failed" });
      }
    };

    socket.on("text", (data: { text?: unknown; quotedText?: unknown; lang?: unknown }, ack) => {
      const text = typeof data?.text === "string" ? data.text.slice(0, 2000).trim() : "";
      if (!text) return ack?.({ ok: false, error: "empty" });
      void inbound({ type: "text", text, quotedText: typeof data.quotedText === "string" ? data.quotedText.slice(0, 500) : null }, ack, data.lang);
    });
    socket.on("image", (data: { dataUrl?: unknown; caption?: unknown; lang?: unknown }, ack) => {
      const media = parseDataUrl(data?.dataUrl);
      if (!media || !media.mime.startsWith("image/")) return ack?.({ ok: false, error: "bad_image" });
      void inbound({ type: "image", text: typeof data.caption === "string" ? data.caption.slice(0, 1000) : "", media }, ack, data.lang);
    });
    socket.on("audio", (data: { dataUrl?: unknown; lang?: unknown }, ack) => {
      const media = parseDataUrl(data?.dataUrl);
      if (!media || !media.mime.startsWith("audio/")) return ack?.({ ok: false, error: "bad_audio" });
      void inbound({ type: "audio", text: null, media }, ack, data.lang);
    });
    socket.on("location", (data: { lat?: unknown; lng?: unknown; label?: unknown; lang?: unknown }, ack) => {
      const lat = Number(data?.lat);
      const lng = Number(data?.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return ack?.({ ok: false, error: "bad_location" });
      void inbound({ type: "location", text: null, location: { lat, lng, label: typeof data.label === "string" ? data.label.slice(0, 120) : undefined } }, ack, data.lang);
    });
  }
}

/** Opens a test session for the dashboard "Test it" panel. A phone makes the session act as that customer. */
export function createTestSession(app: App, opts: { phone?: string | null; draftInstruction?: { text: string; language: "any" | "en" | "ar" } | null }): { sessionId: string; url: string } {
  const sessionId = `test-${randomUUID().slice(0, 18)}`;
  const phone = opts.phone ? normalizePhone(opts.phone, app.cfg.DEFAULT_PHONE_REGION) : null;
  testSessions.set(sessionId, { phone, createdAt: Date.now() });
  if (opts.draftInstruction?.text?.trim()) app.draftInstructions.set(sessionId, { text: opts.draftInstruction.text.trim(), language: opts.draftInstruction.language ?? "any" });
  // Old test sessions are dropped after a day.
  for (const [id, s] of testSessions) {
    if (Date.now() - s.createdAt > 24 * 3600_000) {
      testSessions.delete(id);
      app.draftInstructions.delete(id);
    }
  }
  return { sessionId, url: `${app.cfg.BOT_PUBLIC_URL}/?embed=1&session=${sessionId}` };
}
