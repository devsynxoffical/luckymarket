/** Numbers for the Overview and Analytics pages. Everything is computed from the app database, in the store's timezone. */
import { sql, type SQL } from "drizzle-orm";
import { DateTime } from "luxon";
import type { AnalyticsData, NamedCount, OverviewData, OverviewPeriod, WhatsAppStatus } from "@vyro/core";
import { handovers } from "@vyro/db";
import type { App } from "../context.js";
import { allProducts } from "./catalog.js";
import { displayPhone, handoverViews } from "./store.js";

type Row = Record<string, unknown>;

async function rows<T extends Row = Row>(app: App, query: SQL): Promise<T[]> {
  const res = await app.db.execute(query);
  return res.rows as T[];
}

const num = (v: unknown) => Number(v ?? 0) || 0;

function dayList(app: App, days: number): string[] {
  const today = DateTime.now().setZone(app.cfg.TIMEZONE).startOf("day");
  return Array.from({ length: days }, (_, i) => today.minus({ days: days - 1 - i }).toISODate()!);
}

async function period(app: App, from: Date): Promise<OverviewPeriod> {
  const [m] = await rows(app, sql`
    select count(distinct m.conversation_id) as conversations, count(distinct c.customer_id) as customers
    from messages m join conversations c on c.id = m.conversation_id
    where m.direction = 'in' and m.created_at >= ${from}`);
  const [o] = await rows(app, sql`select count(*) as orders, coalesce(sum(amount_total), 0) as revenue from bot_orders where created_at >= ${from} and state <> 'cancel'`);
  const [h] = await rows(app, sql`select count(*) as handovers from handovers where created_at >= ${from}`);
  const [r] = await rows(app, sql`select avg(latency_ms) as avg from messages where sender = 'bot' and latency_ms is not null and created_at >= ${from}`);
  const conversations = num(m?.conversations);
  const botOrders = num(o?.orders);
  return {
    conversations,
    uniqueCustomers: num(m?.customers),
    botOrders,
    botRevenue: num(o?.revenue),
    conversionRate: conversations ? Math.min(1, botOrders / conversations) : 0,
    handovers: num(h?.handovers),
    avgReplyMs: r?.avg == null ? null : Math.round(num(r.avg)),
  };
}

/** Counts product ids inside events of one type and attaches product names. */
async function productCounts(app: App, type: string, from: Date, limit = 8): Promise<(NamedCount & { productId: number })[]> {
  const counted = await rows(app, sql`
    select pid, count(*) as count from (
      select jsonb_array_elements_text(case when jsonb_typeof(data_json->'productIds') = 'array' then data_json->'productIds' else jsonb_build_array(data_json->'productId') end) as pid
      from events where type = ${type} and created_at >= ${from}
    ) t where pid is not null and pid <> 'null' group by pid order by count(*) desc limit ${limit}`);
  const products = new Map((await allProducts(app)).map((p) => [p.id, p]));
  return counted
    .map((r) => ({ productId: Number(r.pid), count: num(r.count) }))
    .filter((r) => products.has(r.productId))
    .map((r) => ({ ...r, name: products.get(r.productId)!.name, nameAr: products.get(r.productId)!.nameAr }));
}

export async function overview(app: App, whatsapp: WhatsAppStatus): Promise<OverviewData> {
  const tz = app.cfg.TIMEZONE;
  const now = DateTime.now().setZone(tz);
  const todayStart = now.startOf("day").toJSDate();
  const weekStart = now.startOf("day").minus({ days: 6 }).toJSDate();
  const days = dayList(app, 7);
  const convDaily = await rows(app, sql`
    select to_char(created_at at time zone ${tz}, 'YYYY-MM-DD') as d, count(distinct conversation_id) as n
    from messages where direction = 'in' and created_at >= ${weekStart} group by 1`);
  const orderDaily = await rows(app, sql`
    select to_char(created_at at time zone ${tz}, 'YYYY-MM-DD') as d, count(*) as n, coalesce(sum(amount_total), 0) as revenue
    from bot_orders where created_at >= ${weekStart} and state <> 'cancel' group by 1`);
  const convMap = new Map(convDaily.map((r) => [String(r.d), num(r.n)]));
  const orderMap = new Map(orderDaily.map((r) => [String(r.d), r]));
  return {
    currency: app.cfg.CURRENCY,
    today: await period(app, todayStart),
    last7Days: await period(app, weekStart),
    topAskedProducts: (await productCounts(app, "product_asked", weekStart, 6)).map((p) => ({ productId: p.productId, name: p.name, nameAr: p.nameAr ?? "", count: p.count })),
    openHandovers: await handoverViews(app, sql`${handovers.resolvedAt} is null`),
    daily: days.map((date) => ({ date, conversations: convMap.get(date) ?? 0, orders: num(orderMap.get(date)?.n), revenue: num(orderMap.get(date)?.revenue) })),
    aiProvider: app.cfg.aiProvider,
    whatsapp,
  };
}

/** Rough list prices in USD per million tokens, only to show a cost line on the chart. The built-in engine costs nothing. */
function tokenCost(app: App, tokensIn: number, tokensOut: number): number {
  if (app.cfg.aiProvider !== "anthropic") return 0;
  return Math.round(((tokensIn * 2 + tokensOut * 10) / 1_000_000) * 10000) / 10000;
}

const REASON_LABELS: Record<string, string> = {
  price_too_high: "Price too high",
  out_of_stock: "Out of stock",
  delivery_not_available: "Delivery not available",
  delivery_too_slow: "Delivery too slow",
  delivery_fee: "Delivery fee",
  payment_problem: "Payment problem",
  no_matching_product: "No matching product",
  wants_to_think: "Wants to think about it",
  wants_to_see_in_person: "Wants to see it in person",
  other: "Other",
};
const label = (key: string, table: Record<string, string> = REASON_LABELS) => table[key] ?? key.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export async function analytics(app: App, daysIn: number): Promise<AnalyticsData> {
  const days = [7, 14, 30].includes(daysIn) ? daysIn : 7;
  const tz = app.cfg.TIMEZONE;
  const from = DateTime.now().setZone(tz).startOf("day").minus({ days: days - 1 }).toJSDate();
  const dates = dayList(app, days);
  const day = sql`to_char(m.created_at at time zone ${tz}, 'YYYY-MM-DD')`;

  const perChannel = await rows(app, sql`
    select ${day} as d, c.channel, count(*) as n, count(distinct m.conversation_id) as convs
    from messages m join conversations c on c.id = m.conversation_id
    where m.created_at >= ${from} and m.sender <> 'system' group by 1, 2`);
  const convPerDay = await rows(app, sql`
    select ${day} as d, count(distinct m.conversation_id) as n from messages m where m.direction = 'in' and m.created_at >= ${from} group by 1`);
  const convDayMap = new Map(convPerDay.map((r) => [String(r.d), num(r.n)]));
  const messagesOverTime = dates.map((date) => {
    const of = (channel: string) => num(perChannel.find((r) => r.d === date && r.channel === channel)?.n);
    return { date, whatsapp: of("whatsapp"), webchat: of("webchat"), instagram: of("instagram"), conversations: convDayMap.get(date) ?? 0 };
  });

  const [conv] = await rows(app, sql`select count(distinct conversation_id) as n from messages where direction = 'in' and created_at >= ${from}`);
  const stage = async (type: string) => num((await rows(app, sql`select count(distinct conversation_id) as n from events where type = ${type} and created_at >= ${from}`))[0]?.n);
  const [paid] = await rows(app, sql`select count(*) as n from bot_orders where paid_at is not null and created_at >= ${from}`);
  const [orders] = await rows(app, sql`select count(*) as n, coalesce(sum(amount_total), 0) as revenue from bot_orders where created_at >= ${from} and state <> 'cancel'`);
  const orderConvs = await stage("order_created");
  const funnel: AnalyticsData["funnel"] = [
    { stage: "conversations", count: num(conv?.n) },
    { stage: "recommended", count: await stage("product_recommended") },
    { stage: "cart", count: await stage("cart_calculated") },
    { stage: "order", count: orderConvs },
    { stage: "paid", count: num(paid?.n) },
  ];

  const started = await rows(app, sql`
    select coalesce((data_json->>'returning')::boolean, false) as returning, count(*) as n
    from events where type = 'conversation_started' and created_at >= ${from} group by 1`);
  const top = await rows(app, sql`
    select cu.name, cu.phone_e164 as phone, count(*) as orders, coalesce(sum(o.amount_total), 0) as revenue
    from bot_orders o join customers cu on cu.id = o.customer_id
    where o.created_at >= ${from} and o.state <> 'cancel' group by cu.id order by revenue desc limit 5`);

  const obstacleRows = await rows(app, sql`select reason, confirmed, count(*) as n from obstacles where created_at >= ${from} group by 1, 2 order by n desc`);
  const obstacleList = (confirmed: boolean): NamedCount[] => obstacleRows.filter((r) => Boolean(r.confirmed) === confirmed).map((r) => ({ name: label(String(r.reason)), count: num(r.n) }));
  const complaints = await rows(app, sql`select category, count(*) as n from handovers where created_at >= ${from} group by 1 order by n desc`);

  const sentiment = await rows(app, sql`
    select ${day} as d, m.sentiment, count(*) as n from messages m
    where m.direction = 'in' and m.sentiment is not null and m.created_at >= ${from} group by 1, 2`);
  const tokens = await rows(app, sql`
    select ${day} as d, coalesce(sum(m.tokens_in), 0) as tin, coalesce(sum(m.tokens_out), 0) as tout from messages m
    where m.sender = 'bot' and m.created_at >= ${from} group by 1`);
  const [msgTotal] = await rows(app, sql`select count(*) as n from messages where created_at >= ${from} and sender <> 'system'`);

  return {
    currency: app.cfg.CURRENCY,
    days,
    messagesOverTime,
    funnel,
    topAsked: await productCounts(app, "product_asked", from),
    topRecommended: await productCounts(app, "product_recommended", from),
    outOfStockAsked: await productCounts(app, "out_of_stock_asked", from),
    customers: {
      newCustomers: num(started.find((r) => !r.returning)?.n),
      returning: num(started.find((r) => Boolean(r.returning))?.n),
      top: top.map((r) => ({ name: String(r.name ?? "Customer"), phone: displayPhone(String(r.phone)), orders: num(r.orders), revenue: num(r.revenue) })),
    },
    obstacles: { confirmed: obstacleList(true), possible: obstacleList(false) },
    complaintsByCategory: complaints.map((r) => ({ name: label(String(r.category), {}), count: num(r.n) })),
    sentimentTrend: dates.map((date) => {
      const of = (s: string) => num(sentiment.find((r) => r.d === date && r.sentiment === s)?.n);
      return { date, positive: of("positive"), neutral: of("neutral"), negative: of("negative") };
    }),
    aiCost: dates.map((date) => {
      const t = tokens.find((r) => r.d === date);
      return { date, tokensIn: num(t?.tin), tokensOut: num(t?.tout), costUsd: tokenCost(app, num(t?.tin), num(t?.tout)) };
    }),
    totals: { messages: num(msgTotal?.n), conversations: num(conv?.n), orders: num(orders?.n), revenue: num(orders?.revenue), paidOrders: num(paid?.n) },
  };
}

/** Nightly snapshot so history survives even if old messages are pruned later. */
export async function saveDailyStats(app: App): Promise<void> {
  const date = DateTime.now().setZone(app.cfg.TIMEZONE).toISODate()!;
  const data = await period(app, DateTime.now().setZone(app.cfg.TIMEZONE).startOf("day").toJSDate());
  await app.db.execute(sql`
    insert into daily_stats (date, data_json, updated_at) values (${date}, ${JSON.stringify(data)}::jsonb, now())
    on conflict (date) do update set data_json = excluded.data_json, updated_at = now()`);
}
