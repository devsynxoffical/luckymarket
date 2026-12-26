/**
 * Provider-neutral tool loop for the LLM providers.
 * A backend knows how to talk to one API. The loop here runs tools, enforces the call limit and builds the result.
 */
import type { Lang } from "@vyro/core";
import type { ToolDef } from "./tools/index.js";
import { ALL_TOOLS, ToolSession } from "./tools/index.js";
import { buildPrompt, type PromptBlocks } from "./system-prompt.js";
import type { AgentProvider, AgentResult, AgentTurn } from "./types.js";
import { analyse } from "./local/nlu.js";
import { allProducts, synonymGroups } from "../services/catalog.js";
import { listZones } from "../services/delivery.js";

export interface LlmImage {
  base64: string;
  mime: string;
}

export interface LlmHistoryItem {
  role: "user" | "assistant";
  text: string;
  image?: LlmImage | null;
}

export interface LlmCall {
  id: string;
  name: string;
  input: unknown;
}

export interface LlmStep {
  text: string;
  calls: LlmCall[];
  tokensIn: number;
  tokensOut: number;
  /** True when the model stopped for a reason that is not a normal end or a tool request (refusal, token cap). */
  abnormal: boolean;
}

export interface LlmToolResult {
  id: string;
  content: string;
  isError: boolean;
}

export interface LlmSession {
  next(results?: LlmToolResult[]): Promise<LlmStep>;
}

export interface LlmBackend {
  readonly name: string;
  readonly model: string;
  readonly supportsVision: boolean;
  createSession(opts: { prompt: PromptBlocks; tools: ToolDef[]; history: LlmHistoryItem[]; maxTokens: number }): LlmSession;
  /** One plain completion without tools. Used for summaries, image descriptions and eval grading. */
  complete(opts: { system: string; prompt: string; fast?: boolean; maxTokens?: number; image?: LlmImage | null }): Promise<{ text: string; tokensIn: number; tokensOut: number }>;
}

const MAX_TOOL_CALLS = 6;

/** Turns stored messages into alternating user and assistant turns. */
export function toHistory(turn: AgentTurn): LlmHistoryItem[] {
  const items: LlmHistoryItem[] = [];
  for (const m of turn.history) {
    if (m.sender === "system") continue;
    const role = m.direction === "in" ? "user" : "assistant";
    const text = m.type === "audio" ? m.transcript || "[voice note]" : m.type === "image" && m.direction === "in" ? `[photo] ${m.text ?? ""}`.trim() : m.type === "image" ? `[sent a product photo: ${m.text?.split("\n")[0] ?? ""}]` : m.text ?? "";
    if (!text) continue;
    const last = items[items.length - 1];
    if (last && last.role === role) last.text += `\n${text}`;
    else items.push({ role, text });
  }
  while (items.length && items[0].role !== "user") items.shift();
  return items.slice(-30);
}

function currentUserText(turn: AgentTurn): string {
  const { input } = turn;
  const parts: string[] = [];
  if (input.quotedText) parts.push(`[The customer replied to this earlier message: "${input.quotedText.slice(0, 200)}"]`);
  if (input.hasAudio && input.audioFailed) parts.push("[The customer sent a voice note that could not be transcribed. Ask them kindly to type it.]");
  if (input.hasImage && input.imageDescription) parts.push(`[The customer sent a photo. Description: ${input.imageDescription}]`);
  else if (input.hasImage) parts.push("[The customer sent a photo.]");
  if (input.text) parts.push(input.text);
  return parts.join("\n") || "[empty message]";
}

export class LlmAgent implements AgentProvider {
  readonly name: string;

  constructor(private readonly backend: LlmBackend) {
    this.name = backend.name;
  }

  async run(turn: AgentTurn, image?: LlmImage | null): Promise<AgentResult> {
    const session = new ToolSession(turn.app, turn.conversation, turn.customer, turn.state, turn.lang, ALL_TOOLS);
    const prompt = await buildPrompt(turn);
    const history = toHistory(turn);
    const userText = currentUserText(turn);
    const last = history[history.length - 1];
    if (last && last.role === "user") last.text += `\n${userText}`;
    else history.push({ role: "user", text: userText });
    if (image && this.backend.supportsVision) history[history.length - 1].image = image;

    const llm = this.backend.createSession({ prompt, tools: session.definitions, history, maxTokens: turn.app.cfg.AI_MAX_TOKENS });
    let tokensIn = 0;
    let tokensOut = 0;
    let calls = 0;
    let text = "";
    let step = await llm.next();
    for (let round = 0; round < MAX_TOOL_CALLS + 2; round++) {
      tokensIn += step.tokensIn;
      tokensOut += step.tokensOut;
      if (step.text) text = step.text;
      if (step.abnormal) throw new Error("The model stopped without a usable reply");
      if (step.calls.length === 0) break;
      const results: LlmToolResult[] = [];
      for (const call of step.calls) {
        if (calls >= MAX_TOOL_CALLS) {
          results.push({ id: call.id, content: JSON.stringify({ error: { code: "tool_limit", message: "Tool call limit reached for this reply. Answer the customer now with what you have." } }), isError: true });
          continue;
        }
        calls++;
        const out = await session.run(call.name, call.input);
        const failed = Boolean(out && typeof out === "object" && "error" in (out as object));
        results.push({ id: call.id, content: JSON.stringify(out), isError: failed });
      }
      step = await llm.next(results);
    }
    if (!text.trim()) throw new Error("The model returned an empty reply");
    if (!turn.state.greeted) turn.state.greeted = true;

    const nlu = analyse(turn.input.text, { products: await allProducts(turn.app), zones: await listZones(turn.app), synonymGroups: await synonymGroups(turn.app), timezone: turn.app.cfg.TIMEZONE, region: turn.app.cfg.DEFAULT_PHONE_REGION });
    return {
      replies: [{ type: "text", text: cleanReply(text) }, ...session.images],
      intent: intentFromCalls(session.calls.map((c) => c.tool)),
      sentiment: nlu.sentiment,
      tokensIn,
      tokensOut,
      handedOver: session.handedOver,
      toolCalls: session.calls,
    };
  }
}

function intentFromCalls(tools: string[]): string {
  if (tools.includes("handover_to_human")) return "handover";
  if (tools.includes("create_order")) return "order";
  if (tools.includes("calculate_cart")) return "cart";
  if (tools.includes("get_order_status")) return "order_status";
  if (tools.includes("check_delivery")) return "delivery";
  if (tools.includes("search_products") || tools.includes("get_similar_products")) return "product_search";
  if (tools.includes("get_product")) return "product_question";
  if (tools.includes("get_active_offers")) return "offers";
  return "chat";
}

/** WhatsApp has no markdown headings or tables. Bold stays: WhatsApp renders single asterisks. */
export function cleanReply(text: string): string {
  return text
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.+?)\*\*/g, "*$1*")
    .replace(/^\s*[•*]\s+/gm, "- ")
    .replace(/\u2014/g, ",")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function replyLanguageNote(lang: Lang): string {
  return lang === "ar" ? "Reply in Arabic." : "Reply in English.";
}
