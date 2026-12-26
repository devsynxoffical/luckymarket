/** Rolling conversation summary (spec 7.5). Uses the fast LLM when one is configured, otherwise a compact factual summary. */
import { eq } from "drizzle-orm";
import { conversations } from "@vyro/db";
import { getBackend } from "../agent/agent.js";
import { loadState } from "../agent/types.js";
import type { App } from "../context.js";
import { getProducts } from "./catalog.js";
import { recentMessages, type ConversationRow } from "./store.js";

const EVERY = 10;

function factual(names: string[], conv: ConversationRow): string {
  const st = loadState(conv.stateJson);
  const parts: string[] = [];
  const s = st.slots;
  if (s.occasion || s.recipient) parts.push(`Looking for a gift${s.recipient ? ` for ${s.recipient}` : ""}${s.occasion ? ` (${s.occasion})` : ""}.`);
  if (s.budget) parts.push(`Budget about ${s.budget}.`);
  if (s.category) parts.push(`Interested in ${s.category}.`);
  if (names.length) parts.push(`Cart: ${names.join(", ")}.`);
  if (s.area) parts.push(`Delivery area: ${s.area}.`);
  if (st.lastOrder) parts.push(`Order ${st.lastOrder.name} created.`);
  return parts.join(" ");
}

export async function maybeSummarize(app: App, conversationId: string): Promise<void> {
  const [conv] = await app.db.select().from(conversations).where(eq(conversations.id, conversationId));
  if (!conv || conv.messagesSinceSummary < EVERY) return;
  try {
    const st = loadState(conv.stateJson);
    const cartNames = (await getProducts(app, st.cart.map((l) => l.productId))).map((p) => p.name);
    let summary = factual(cartNames, conv);
    const backend = await getBackend(app);
    if (backend) {
      const msgs = await recentMessages(app, conversationId, 30);
      const transcript = msgs
        .filter((m) => m.sender !== "system" && (m.text || m.transcript))
        .map((m) => `${m.direction === "in" ? "Customer" : "Store"}: ${(m.transcript || m.text || "").slice(0, 300)}`)
        .join("\n");
      const { text } = await backend.complete({
        system: "You keep short internal notes about a customer conversation for a store assistant. English only, at most 60 words, facts only: what the customer wants, preferences, decisions, open questions.",
        prompt: `Previous notes: ${conv.summary || "none"}\n\nRecent messages:\n${transcript}\n\nWrite the updated notes.`,
        fast: true,
        maxTokens: 160,
      });
      if (text) summary = text;
    }
    await app.db.update(conversations).set({ summary: summary || conv.summary, messagesSinceSummary: 0 }).where(eq(conversations.id, conversationId));
  } catch (err) {
    app.log.warn({ err: (err as Error).message }, "Summary update failed");
  }
}
