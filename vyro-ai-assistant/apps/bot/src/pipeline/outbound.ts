/** Sends replies: WhatsApp-sized messages, typing indicator, human-like delay, and a full record of what was sent. */
import { toolCalls } from "@vyro/db";
import type { MessageSender, Sentiment } from "@vyro/core";
import type { ToolCallRecord } from "../agent/types.js";
import type { OutboundPayload } from "../channels/types.js";
import type { App } from "../context.js";
import { saveMessage, type ConversationRow, type MessageRow } from "../services/store.js";

const MAX_CHARS = 600;

/** Splits a long reply at paragraph, line or sentence borders so no message is longer than about 600 characters. */
export function splitText(text: string, max = MAX_CHARS): string[] {
  const clean = text.trim();
  if (clean.length <= max) return clean ? [clean] : [];
  const out: string[] = [];
  let current = "";
  const push = () => {
    if (current.trim()) out.push(current.trim());
    current = "";
  };
  const addPiece = (piece: string, joiner: string) => {
    if (!piece) return;
    if ((current + joiner + piece).trim().length <= max) {
      current = current ? current + joiner + piece : piece;
      return;
    }
    push();
    if (piece.length <= max) {
      current = piece;
      return;
    }
    // A single piece longer than the limit: cut at sentence ends, then at spaces.
    const sentences = piece.split(/(?<=[.!?؟])\s+/);
    if (sentences.length > 1) {
      for (const s of sentences) addPiece(s, " ");
      return;
    }
    let rest = piece;
    while (rest.length > max) {
      let cut = rest.lastIndexOf(" ", max);
      if (cut < max * 0.5) cut = max;
      out.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    current = rest;
  };
  for (const para of clean.split(/\n{2,}/)) {
    if (para.length <= max) {
      addPiece(para, "\n\n");
      continue;
    }
    for (const line of para.split("\n")) addPiece(line, "\n");
    push();
  }
  push();
  return out;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface ReplyMeta {
  sender: MessageSender;
  senderUserId?: string | null;
  intent?: string | null;
  sentiment?: Sentiment | null;
  latencyMs?: number | null;
  tokensIn?: number | null;
  tokensOut?: number | null;
  toolCalls?: ToolCallRecord[];
  /** Automated messages (birthday, abandoned cart) skip the typing delay. */
  instant?: boolean;
  extraMeta?: Record<string, unknown>;
}

/** Saves and delivers a list of payloads to the conversation's channel. Returns the stored rows. */
export async function sendReplies(app: App, conversation: ConversationRow, payloads: OutboundPayload[], meta: ReplyMeta): Promise<MessageRow[]> {
  const channel = app.channels.get(conversation.channel);
  const address = conversation.address;
  const units: OutboundPayload[] = [];
  for (const p of payloads) {
    if (p.type === "text") for (const chunk of splitText(p.text)) units.push({ type: "text", text: chunk });
    else units.push(p);
  }
  const rows: MessageRow[] = [];
  const [minDelay, maxDelay] = app.runtime.typingDelay;
  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    const ready = Boolean(channel?.isReady(address));
    if (ready && !meta.instant && maxDelay > 0) {
      await channel!.setTyping(address, true).catch(() => undefined);
      await sleep(minDelay + Math.random() * (maxDelay - minDelay));
    }
    const first = i === 0;
    const row = await saveMessage(app, {
      conversationId: conversation.id,
      direction: "out",
      sender: meta.sender,
      senderUserId: meta.senderUserId ?? null,
      type: unit.type === "image" ? (unit.product ? "product" : "image") : "text",
      text: unit.type === "image" ? unit.caption : unit.text,
      mediaUrl: unit.type === "image" ? unit.url : null,
      meta: { ...(unit.type === "image" && unit.product ? { product: unit.product } : {}), ...(meta.extraMeta ?? {}) },
      intent: first ? meta.intent ?? null : null,
      sentiment: first ? meta.sentiment ?? null : null,
      latencyMs: first ? meta.latencyMs ?? null : null,
      tokensIn: first ? meta.tokensIn ?? null : null,
      tokensOut: first ? meta.tokensOut ?? null : null,
    });
    rows.push(row);
    if (first && meta.toolCalls?.length) {
      await app.db.insert(toolCalls).values(
        meta.toolCalls.map((c) => ({ messageId: row.id, conversationId: conversation.id, tool: c.tool, inputJson: c.input ?? null, outputJson: c.output ?? null, ok: c.ok, ms: c.ms })),
      );
    }
    if (ready) {
      try {
        await channel!.send(address, unit, { messageId: row.id, createdAt: row.createdAt.toISOString(), sender: meta.sender === "customer" ? "bot" : meta.sender });
      } catch (err) {
        app.log.error({ err: (err as Error).message, channel: conversation.channel }, "Could not deliver a message");
      }
    } else {
      app.log.warn({ channel: conversation.channel }, "Channel not ready, message stored but not delivered");
    }
  }
  if (channel?.isReady(address)) await channel.setTyping(address, false).catch(() => undefined);
  return rows;
}
