import type { Lang, Sentiment } from "@vyro/core";
import type { OutboundPayload } from "../channels/types.js";
import type { App } from "../context.js";
import type { ConversationRow, CustomerRow, MessageRow } from "../services/store.js";

export interface CartLine {
  productId: number;
  variantId: number;
  qty: number;
  /** False while a product with sizes still needs the customer's choice. */
  chosen?: boolean;
}

export interface QuoteSnapshot {
  orderRef: string;
  lines: { name: string; qty: number; total: number; kind: "product" | "discount" | "delivery" }[];
  subtotal: number;
  discounts: { name: string; amount: number }[];
  deliveryFee: number;
  freeDelivery: boolean;
  total: number;
}

/** Working memory of one conversation. Stored in conversations.state_json. */
export interface ConvState {
  cart: CartLine[];
  lastShown: number[];
  focus: number | null;
  slots: {
    occasion?: string;
    recipient?: string;
    budget?: number;
    category?: string;
    color?: string;
    material?: string;
    area?: string;
    date?: string;
    giftMessage?: string | null;
    recipientName?: string;
    recipientPhone?: string;
    customerName?: string;
  };
  /** The one question the assistant is waiting on. */
  pending: null | "clarify" | "area" | "date" | "gift_message" | "recipient" | "confirm" | "name" | "resume_cart" | "resume_order" | "variant" | "add_focus" | "bundle";
  stage: "idle" | "ordering";
  draftOrderId: number | null;
  coupon: string | null;
  mentionedOffers: string[];
  askedClarify: boolean;
  failures: number;
  lastQuote: QuoteSnapshot | null;
  lastOrder: { name: string; paymentUrl: string; total: number } | null;
  greeted: boolean;
  lang: Lang | null;
  /** Set by the pipeline when the customer writes again after a long silence. */
  resumed?: boolean;
}

export function emptyState(): ConvState {
  return {
    cart: [],
    lastShown: [],
    focus: null,
    slots: {},
    pending: null,
    stage: "idle",
    draftOrderId: null,
    coupon: null,
    mentionedOffers: [],
    askedClarify: false,
    failures: 0,
    lastQuote: null,
    lastOrder: null,
    greeted: false,
    lang: null,
  };
}

export function loadState(raw: unknown): ConvState {
  const base = emptyState();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<ConvState>;
  return { ...base, ...r, slots: { ...base.slots, ...(r.slots ?? {}) }, cart: r.cart ?? [], lastShown: r.lastShown ?? [], mentionedOffers: r.mentionedOffers ?? [] };
}

export interface TurnInput {
  /** Everything the customer sent in this debounce window, joined. */
  text: string;
  hasImage: boolean;
  imageDescription: string | null;
  hasAudio: boolean;
  audioFailed: boolean;
  quotedText: string | null;
}

export interface AgentTurn {
  app: App;
  conversation: ConversationRow;
  customer: CustomerRow;
  state: ConvState;
  input: TurnInput;
  history: MessageRow[];
  lang: Lang;
}

export interface ToolCallRecord {
  tool: string;
  input: unknown;
  output: unknown;
  ok: boolean;
  ms: number;
}

export interface AgentResult {
  replies: OutboundPayload[];
  intent: string;
  sentiment: Sentiment;
  tokensIn: number;
  tokensOut: number;
  handedOver: boolean;
  toolCalls: ToolCallRecord[];
}

export interface AgentProvider {
  readonly name: string;
  run(turn: AgentTurn): Promise<AgentResult>;
}
