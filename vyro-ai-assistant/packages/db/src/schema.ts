import { sql } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").$type<"admin" | "agent">().notNull().default("agent"),
  name: text("name").notNull(),
  createdAt: createdAt(),
});

export const customers = pgTable(
  "customers",
  {
    id: id(),
    phoneE164: text("phone_e164").notNull(),
    odooPartnerId: integer("odoo_partner_id"),
    name: text("name"),
    language: text("language").$type<"en" | "ar">(),
    optIn: boolean("opt_in").notNull().default(false),
    optedOutAt: timestamp("opted_out_at", { withTimezone: true }),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    /** Long-term facts the customer shared: favourite colour, past occasions and so on. */
    factsJson: jsonb("facts_json").$type<Record<string, string>>().notNull().default({}),
    isTest: boolean("is_test").notNull().default(false),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("customers_phone_idx").on(t.phoneE164)],
);

export const conversations = pgTable(
  "conversations",
  {
    id: id(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    channel: text("channel").$type<"whatsapp" | "webchat" | "instagram">().notNull(),
    /** Where replies go: WhatsApp JID or web chat session id. */
    address: text("address").notNull().default(""),
    mode: text("mode").$type<"bot" | "human">().notNull().default("bot"),
    status: text("status").$type<"open" | "resolved">().notNull().default("open"),
    assignedUserId: uuid("assigned_user_id").references(() => users.id, { onDelete: "set null" }),
    summary: text("summary"),
    /** Working memory of the agent for this conversation (cart, shown products, pending question). */
    stateJson: jsonb("state_json").$type<Record<string, unknown>>().notNull().default({}),
    unread: integer("unread").notNull().default(0),
    messagesSinceSummary: integer("messages_since_summary").notNull().default(0),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("conversations_customer_idx").on(t.customerId), index("conversations_last_idx").on(t.lastMessageAt)],
);

export const messages = pgTable(
  "messages",
  {
    id: id(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    direction: text("direction").$type<"in" | "out">().notNull(),
    sender: text("sender").$type<"customer" | "bot" | "staff" | "system">().notNull(),
    senderUserId: uuid("sender_user_id").references(() => users.id, { onDelete: "set null" }),
    type: text("type").$type<"text" | "image" | "audio" | "location" | "product" | "system">().notNull().default("text"),
    text: text("text"),
    mediaUrl: text("media_url"),
    transcript: text("transcript"),
    waMessageId: text("wa_message_id"),
    metaJson: jsonb("meta_json").$type<Record<string, unknown>>().notNull().default({}),
    intent: text("intent"),
    sentiment: text("sentiment").$type<"positive" | "neutral" | "negative">(),
    latencyMs: integer("latency_ms"),
    tokensIn: integer("tokens_in"),
    tokensOut: integer("tokens_out"),
    createdAt: createdAt(),
  },
  (t) => [index("messages_conversation_idx").on(t.conversationId, t.createdAt), index("messages_created_idx").on(t.createdAt)],
);

export const toolCalls = pgTable(
  "tool_calls",
  {
    id: id(),
    messageId: uuid("message_id").references(() => messages.id, { onDelete: "cascade" }),
    conversationId: uuid("conversation_id").references(() => conversations.id, { onDelete: "cascade" }),
    tool: text("tool").notNull(),
    inputJson: jsonb("input_json"),
    outputJson: jsonb("output_json"),
    ok: boolean("ok").notNull().default(true),
    ms: integer("ms").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("tool_calls_message_idx").on(t.messageId)],
);

export const handovers = pgTable("handovers", {
  id: id(),
  conversationId: uuid("conversation_id")
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  category: text("category").notNull(),
  summary: text("summary").notNull().default(""),
  createdAt: createdAt(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  resolvedBy: uuid("resolved_by").references(() => users.id, { onDelete: "set null" }),
});

export const instructions = pgTable("instructions", {
  id: id(),
  text: text("text").notNull(),
  language: text("language").$type<"any" | "en" | "ar">().notNull().default("any"),
  active: boolean("active").notNull().default(true),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

export const faq = pgTable("faq", {
  id: id(),
  question: text("question").notNull(),
  answerEn: text("answer_en").notNull().default(""),
  answerAr: text("answer_ar").notNull().default(""),
  source: text("source").$type<"manual" | "correction">().notNull().default("manual"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
});

export const catalogCache = pgTable(
  "catalog_cache",
  {
    odooProductId: integer("odoo_product_id").primaryKey(),
    dataJson: jsonb("data_json").notNull(),
    searchEn: text("search_en").notNull().default(""),
    searchAr: text("search_ar").notNull().default(""),
    price: doublePrecision("price").notNull().default(0),
    inStock: boolean("in_stock").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("catalog_search_idx").using(
      "gin",
      sql`to_tsvector('simple', ${t.searchEn} || ' ' || ${t.searchAr})`,
    ),
  ],
);

export const synonyms = pgTable("synonyms", {
  id: id(),
  terms: text("terms").array().notNull(),
});

export const deliveryZones = pgTable("delivery_zones", {
  id: id(),
  nameEn: text("name_en").notNull(),
  nameAr: text("name_ar").notNull(),
  fee: doublePrecision("fee").notNull().default(0),
  sameDayCutoff: text("same_day_cutoff").notNull().default("14:00"),
  supported: boolean("supported").notNull().default(true),
  aliases: text("aliases").array().notNull().default(sql`'{}'::text[]`),
});

export const automationRuns = pgTable(
  "automation_runs",
  {
    id: id(),
    job: text("job").notNull(),
    customerId: uuid("customer_id").references(() => customers.id, { onDelete: "cascade" }),
    /** Dedupe key: birthday uses "<partner>:<year>", abandoned cart uses the Odoo order id. */
    refKey: text("ref_key"),
    payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().notNull().default({}),
    status: text("status").$type<"sent" | "dry_run" | "skipped" | "failed">().notNull(),
    detail: text("detail"),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("automation_runs_job_idx").on(t.job, t.sentAt)],
);

export const obstacles = pgTable("obstacles", {
  id: id(),
  conversationId: uuid("conversation_id")
    .notNull()
    .references(() => conversations.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  confirmed: boolean("confirmed").notNull().default(false),
  productIds: integer("product_ids").array().notNull().default(sql`'{}'::integer[]`),
  createdAt: createdAt(),
});

export const events = pgTable(
  "events",
  {
    id: id(),
    conversationId: uuid("conversation_id").references(() => conversations.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    dataJson: jsonb("data_json").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index("events_type_idx").on(t.type, t.createdAt)],
);

export const botOrders = pgTable(
  "bot_orders",
  {
    id: id(),
    conversationId: uuid("conversation_id").references(() => conversations.id, { onDelete: "set null" }),
    customerId: uuid("customer_id").references(() => customers.id, { onDelete: "cascade" }),
    odooOrderId: integer("odoo_order_id").notNull(),
    name: text("name").notNull(),
    amountTotal: doublePrecision("amount_total").notNull().default(0),
    state: text("state").notNull().default("sent"),
    paymentUrl: text("payment_url"),
    itemsJson: jsonb("items_json").notNull().default([]),
    createdAt: createdAt(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("bot_orders_odoo_idx").on(t.odooOrderId)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  valueJson: jsonb("value_json").notNull(),
});

export const auditLog = pgTable("audit_log", {
  id: id(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  target: text("target"),
  dataJson: jsonb("data_json"),
  createdAt: createdAt(),
});

export const dailyStats = pgTable("daily_stats", {
  date: text("date").primaryKey(),
  dataJson: jsonb("data_json").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
