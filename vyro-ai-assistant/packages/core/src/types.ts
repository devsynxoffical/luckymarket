/**
 * Shared domain and API types.
 * The bot REST API returns exactly these shapes and the dashboard consumes them.
 */

export type Lang = "en" | "ar";
export type Role = "admin" | "agent";
export type Channel = "whatsapp" | "webchat" | "instagram";
export type ConversationMode = "bot" | "human";
export type ConversationStatus = "open" | "resolved";
export type MessageDirection = "in" | "out";
export type MessageSender = "customer" | "bot" | "staff" | "system";
export type MessageType = "text" | "image" | "audio" | "location" | "product" | "system";
export type Sentiment = "positive" | "neutral" | "negative";

/* ---------- Catalog ---------- */

export interface CatalogVariant {
  id: number;
  name: string;
  attributes: Record<string, string>;
  price: number;
  stock: number;
}

export interface CatalogProduct {
  id: number; // product.template id in Odoo
  defaultVariantId: number;
  name: string;
  nameAr: string;
  category: string; // English category name, for example "Bracelets"
  categoryAr: string;
  price: number;
  description: string;
  descriptionAr: string;
  material: string;
  color: string;
  sizeInfo: string;
  occasions: string[];
  stock: number;
  inStock: boolean;
  lowStock: boolean;
  isGiftCard: boolean;
  isFlower: boolean;
  aiTranslated: boolean;
  imageUrl: string | null;
  url: string | null;
  variants: CatalogVariant[];
  updatedAt: string;
}

export interface OfferView {
  id: string; // "odoo:12" or "staff:<uuid>"
  source: "odoo" | "staff";
  name: string;
  description: string;
  programType?: string;
  active: boolean;
  endsAt?: string | null;
}

export interface DeliveryZone {
  id: string;
  nameEn: string;
  nameAr: string;
  fee: number;
  sameDayCutoff: string; // "HH:mm"
  supported: boolean;
  aliases: string[];
}

/* ---------- Conversations ---------- */

export interface ToolCallView {
  id: string;
  tool: string;
  input: unknown;
  output: unknown;
  ok: boolean;
  ms: number;
}

export interface ProductCardView {
  id: number;
  name: string;
  nameAr: string;
  price: number;
  imageUrl: string | null;
  url: string | null;
}

export interface MessageView {
  id: string;
  conversationId: string;
  direction: MessageDirection;
  sender: MessageSender;
  senderName?: string | null;
  type: MessageType;
  text: string | null;
  mediaUrl: string | null;
  transcript: string | null;
  product?: ProductCardView | null;
  createdAt: string;
  latencyMs?: number | null;
  tokensIn?: number | null;
  tokensOut?: number | null;
  intent?: string | null;
  sentiment?: Sentiment | null;
  toolCalls?: ToolCallView[];
  corrected?: boolean;
}

export interface CustomerCard {
  id: string;
  name: string | null;
  phone: string;
  language: Lang | null;
  optIn: boolean;
  optedOutAt: string | null;
  tags: string[];
  odooPartnerId: number | null;
  birthday: string | null;
  email: string | null;
  returning: boolean;
  pastOrders: { name: string; date: string; total: number; state: string }[];
  createdAt: string;
}

export interface ConversationListItem {
  id: string;
  customerId: string;
  customerName: string | null;
  customerPhone: string;
  channel: Channel;
  mode: ConversationMode;
  status: ConversationStatus;
  needsHuman: boolean;
  lastMessageText: string | null;
  lastMessageAt: string | null;
  lastSender: MessageSender | null;
  unread: number;
  assignedUserName: string | null;
}

export interface HandoverView {
  id: string;
  conversationId: string;
  reason: string;
  category: string;
  summary: string;
  createdAt: string;
  resolvedAt: string | null;
  resolvedByName: string | null;
  customerName?: string | null;
  customerPhone?: string;
}

export interface ConversationDetail {
  conversation: ConversationListItem & { summary: string | null };
  customer: CustomerCard;
  messages: MessageView[];
  handovers: HandoverView[];
}

/* ---------- Staff content ---------- */

export interface Instruction {
  id: string;
  text: string;
  language: "any" | Lang;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdByName: string | null;
  createdAt: string;
}

export interface FaqEntry {
  id: string;
  question: string;
  answerEn: string;
  answerAr: string;
  source: "manual" | "correction";
  active: boolean;
  createdAt: string;
}

export interface SynonymGroup {
  id: string;
  terms: string[];
}

/* ---------- Automations ---------- */

export type AutomationJob = "birthday" | "abandoned_cart";

export interface AutomationConfig {
  job: AutomationJob;
  enabled: boolean;
  templateEn: string;
  templateAr: string;
  /** birthday: "HH:mm" local send time. abandoned_cart: minimum hours since the cart was last changed. */
  sendTime: string;
  delayHours: number;
  maxAgeHours: number;
  dailyLimit: number;
}

export interface AutomationRun {
  id: string;
  job: AutomationJob;
  customerName: string | null;
  customerPhone: string | null;
  status: "sent" | "dry_run" | "skipped" | "failed";
  detail: string | null;
  preview: string | null;
  sentAt: string;
}

export interface AutomationRunResult {
  ok: boolean;
  status: AutomationRun["status"];
  message: string;
  preview?: string;
  /** Set when WhatsApp is not connected and the message went to a web chat the tester can open. */
  chatUrl?: string;
}

/* ---------- Analytics ---------- */

export interface OverviewPeriod {
  conversations: number;
  uniqueCustomers: number;
  botOrders: number;
  botRevenue: number;
  conversionRate: number; // 0..1
  handovers: number;
  avgReplyMs: number | null;
}

export interface OverviewData {
  currency: string;
  today: OverviewPeriod;
  last7Days: OverviewPeriod;
  topAskedProducts: { productId: number; name: string; nameAr: string; count: number }[];
  openHandovers: HandoverView[];
  daily: { date: string; conversations: number; orders: number; revenue: number }[];
  aiProvider: string;
  whatsapp: WhatsAppStatus;
}

export interface NamedCount {
  name: string;
  nameAr?: string;
  count: number;
}

export interface AnalyticsData {
  currency: string;
  days: number;
  messagesOverTime: { date: string; whatsapp: number; webchat: number; instagram: number; conversations: number }[];
  funnel: { stage: "conversations" | "recommended" | "cart" | "order" | "paid"; count: number }[];
  topAsked: NamedCount[];
  topRecommended: NamedCount[];
  outOfStockAsked: NamedCount[];
  customers: { newCustomers: number; returning: number; top: { name: string; phone: string; orders: number; revenue: number }[] };
  obstacles: { confirmed: NamedCount[]; possible: NamedCount[] };
  complaintsByCategory: NamedCount[];
  sentimentTrend: { date: string; positive: number; neutral: number; negative: number }[];
  aiCost: { date: string; tokensIn: number; tokensOut: number; costUsd: number }[];
  totals: { messages: number; conversations: number; orders: number; revenue: number; paidOrders: number };
}

/* ---------- Settings ---------- */

export interface StoreFacts {
  workingHours: string;
  workingHoursAr: string;
  deliveryPolicy: string;
  deliveryPolicyAr: string;
  returnPolicy: string;
  returnPolicyAr: string;
  paymentMethods: string;
  paymentMethodsAr: string;
  about: string;
  aboutAr: string;
}

export interface Branding {
  storeName: string;
  logoUrl: string | null;
  primaryColor: string;
}

export interface AppSettings {
  branding: Branding;
  storeFacts: StoreFacts;
  staffAlertNumber: string;
  languages: Lang[];
  currency: string;
  timezone: string;
  /** Read-only info for the Settings page. */
  aiProvider: string;
  aiModel: string;
  voiceNotes: boolean;
  odooUrl: string;
  webchatUrl: string;
}

export interface WhatsAppStatus {
  enabled: boolean;
  state: "disabled" | "connecting" | "qr" | "connected" | "logged_out" | "error";
  phone: string | null;
  name: string | null;
  qr: string | null; // data URL of the QR image when state is "qr"
  pairingCode: string | null;
  lastMessageAt: string | null;
  sentToday: number;
  dailyLimit: number;
  error?: string | null;
}

export interface UserView {
  id: string;
  email: string;
  name: string;
  role: Role;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  userName: string | null;
  action: string;
  target: string | null;
  data: unknown;
  createdAt: string;
}

/* ---------- Realtime events (socket.io) ---------- */

export interface AdminSocketEvents {
  "message:new": { conversationId: string; message: MessageView };
  "conversation:updated": { conversation: ConversationListItem };
  "handover:new": { handover: HandoverView };
  "whatsapp:status": WhatsAppStatus;
}

export interface WebchatOutbound {
  id: string;
  sender: MessageSender;
  type: MessageType;
  text: string | null;
  mediaUrl: string | null;
  product?: ProductCardView | null;
  createdAt: string;
}
