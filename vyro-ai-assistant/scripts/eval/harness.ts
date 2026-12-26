/** Runs conversations in process through the real pipeline, tools and Odoo, capturing what the web chat channel would show. */
import { randomUUID } from "node:crypto";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { buildApp, handleInbound, whenIdle, type App, type ChannelAdapter, type InboundMessage, type OutboundPayload } from "@vyro/bot";
import { conversations, customers, handovers, toolCalls } from "@vyro/db";

export interface Captured {
  type: "text" | "image";
  text: string;
  productId?: number;
}

export interface ToolRecord {
  tool: string;
  input: unknown;
  output: unknown;
  ok: boolean;
}

export interface TurnResult {
  replies: Captured[];
  /** All text the customer would read in this turn, captions included. */
  text: string;
  tools: ToolRecord[];
  mode: "bot" | "human";
  handoverCategories: string[];
  conversationId: string;
  customerId: string;
  ms: number;
}

export class Harness {
  readonly app: App;
  private outbox = new Map<string, Captured[]>();

  constructor(app?: App) {
    this.app = app ?? buildApp({ instant: true });
    const channel: ChannelAdapter = {
      name: "webchat",
      isReady: () => true,
      send: async (address: string, payload: OutboundPayload) => {
        const list = this.outbox.get(address) ?? [];
        list.push(payload.type === "image" ? { type: "image", text: payload.caption, productId: payload.product?.id } : { type: "text", text: payload.text });
        this.outbox.set(address, list);
        return {};
      },
      setTyping: async () => {},
    };
    this.app.channels.set("webchat", channel);
  }

  newSession(prefix = "eval"): string {
    return `${prefix}-${randomUUID().slice(0, 12)}`;
  }

  /** Sends one customer message and returns everything the assistant sent back. */
  async say(session: string, text: string, extra: Partial<InboundMessage> = {}): Promise<Captured[]> {
    return (await this.turn(session, text, extra)).replies;
  }

  async turn(session: string, text: string | null, extra: Partial<InboundMessage> = {}): Promise<TurnResult> {
    this.outbox.set(session, []);
    const since = new Date(Date.now() - 5);
    const started = Date.now();
    const res = await handleInbound(this.app, { channel: "webchat", address: session, customerKey: extra.customerKey ?? `webchat:${session}`, type: "text", text, ...extra }, { isTest: true });
    await whenIdle();
    const ms = Date.now() - started;
    const replies = this.outbox.get(session) ?? [];
    const { db } = this.app;
    const calls = await db.select().from(toolCalls).where(and(eq(toolCalls.conversationId, res.conversationId), gte(toolCalls.createdAt, since))).orderBy(toolCalls.createdAt);
    const [conv] = await db.select().from(conversations).where(eq(conversations.id, res.conversationId));
    const open = await db.select().from(handovers).where(eq(handovers.conversationId, res.conversationId));
    return {
      replies,
      text: replies.map((r) => r.text).join("\n"),
      tools: calls.map((c) => ({ tool: c.tool, input: c.inputJson, output: c.outputJson, ok: c.ok })),
      mode: conv?.mode ?? "bot",
      handoverCategories: open.map((h) => h.category),
      conversationId: res.conversationId,
      customerId: res.customerId,
      ms,
    };
  }

  /** Pretends that the conversation went quiet: moves everything said so far back in time. */
  async age(conversationId: string, hours: number): Promise<void> {
    await this.app.db.execute(sql`update messages set created_at = created_at - make_interval(hours => ${hours}) where conversation_id = ${conversationId}`);
  }

  /** Removes a customer with all conversations, so a scenario starts from nothing. */
  async forget(customerKeys: string[]): Promise<void> {
    if (customerKeys.length) await this.app.db.delete(customers).where(inArray(customers.phoneE164, customerKeys));
  }
}
