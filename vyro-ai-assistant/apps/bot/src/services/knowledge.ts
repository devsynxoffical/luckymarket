import { and, desc, eq, isNull, lte, gte, or } from "drizzle-orm";
import { normalizeText, stemArabicToken, tokenize, type Lang } from "@vyro/core";
import { faq, instructions } from "@vyro/db";
import type { App } from "../context.js";
import { expandTokens, synonymGroups } from "./catalog.js";

export interface ActiveInstruction {
  id: string;
  text: string;
  language: "any" | Lang;
  createdAt: Date;
  draft?: boolean;
}

/** Instructions that apply right now, newest first. A "Test it" draft is added for that session only. */
export async function activeInstructions(app: App, sessionKey?: string): Promise<ActiveInstruction[]> {
  const now = new Date();
  const rows = await app.db
    .select()
    .from(instructions)
    .where(
      and(
        eq(instructions.active, true),
        or(isNull(instructions.startsAt), lte(instructions.startsAt, now)),
        or(isNull(instructions.endsAt), gte(instructions.endsAt, now)),
      ),
    )
    .orderBy(desc(instructions.createdAt));
  const list: ActiveInstruction[] = rows.map((r) => ({ id: r.id, text: r.text, language: r.language, createdAt: r.createdAt }));
  const draft = sessionKey ? app.draftInstructions.get(sessionKey) : undefined;
  if (draft) list.unshift({ id: "draft", text: draft.text, language: draft.language, createdAt: now, draft: true });
  return list;
}

export async function activeFaq(app: App) {
  return app.db.select().from(faq).where(eq(faq.active, true)).orderBy(desc(faq.createdAt));
}

const GENERIC = new Set(
  "do you have is are the a an of for to and or we our your you i my me can could will would what when where how why this that it with all any some get got please on in at be as by from week today now there here does did yes no ok okay sure yep yeah nope thanks thank hi hello hey great good fine perfect".split(" "),
);
const GENERIC_AR = new Set(
  ["هل", "في", "من", "على", "عن", "عندكم", "عندك", "ممكن", "لو", "سمحت", "كيف", "متى", "وين", "ايش", "شو", "هذا", "هذي", "كل", "مع", "او", "ولا", "انا", "انتم", "لكم", "لنا", "لي", "يا", "ما", "هو", "هي", "اذا", "الي", "اللي", "نعم", "لا", "اي", "ايوه", "ايوا", "تمام", "طيب", "اوكي", "شكرا", "مشكور", "هلا", "مرحبا", "زين", "حلو"].map((w) => normalizeText(w)),
);

export function contentTokens(text: string): string[] {
  return tokenize(text)
    .map((t) => stemArabicToken(t))
    .filter((t) => t.length > 1 && !GENERIC.has(t) && !GENERIC_AR.has(t) && !/^\d+$/.test(t));
}

/** Light English stemming so "wrapping" matches "wrap" and "returns" matches "return". */
const stemEn = (t: string) => (/^[a-z]+$/.test(t) && t.length > 4 ? t.replace(/(ing|ed|es|s)$/, "") : t);

/**
 * Everyday shop words in both languages. They let an Arabic question find an instruction staff wrote in English
 * and the other way round. Staff can add their own word groups in the dashboard (Settings, Words).
 */
const BRIDGE: string[][] = [
  ["wrap", "wrapping", "packaging", "تغليف", "يغلف", "تغلفون", "مغلف"],
  ["gift", "gifts", "present", "هدية", "هدايا", "هديه"],
  ["free", "مجاني", "مجانا", "مجانية", "ببلاش"],
  ["delivery", "deliver", "shipping", "توصيل", "شحن", "توصلون"],
  ["discount", "sale", "خصم", "تخفيض", "تخفيضات"],
  ["offer", "promotion", "عرض", "عروض"],
  ["return", "refund", "استرجاع", "ارجاع", "استرداد"],
  ["exchange", "replace", "استبدال", "تبديل"],
  ["payment", "pay", "دفع", "الدفع"],
  ["cash", "كاش", "نقد", "نقدا"],
  ["card", "visa", "بطاقة", "فيزا"],
  ["warranty", "guarantee", "ضمان"],
  ["engraving", "engrave", "نقش", "حفر"],
  ["size", "sizes", "resize", "مقاس", "مقاسات", "قياس"],
  ["order", "orders", "طلب", "طلبات", "طلبية"],
  ["week", "اسبوع", "الاسبوع"],
  ["today", "اليوم"],
  ["tomorrow", "بكرة", "باكر", "غدا"],
  ["open", "hours", "دوام", "تفتحون", "مفتوح"],
  ["branch", "shop", "store", "فرع", "محل", "متجر"],
  ["message", "note", "رسالة", "كرت"],
  ["custom", "personalised", "personalized", "تخصيص", "مخصص"],
  ["gold", "ذهب", "ذهبي"],
  ["silver", "فضة", "فضي"],
  ["flowers", "roses", "ورد", "زهور"],
  ["eid", "عيد"],
  ["ramadan", "رمضان"],
];
let bridgeIndex: Map<string, Set<string>> | null = null;
const bridgeKey = (term: string) => contentTokens(term).map(stemEn)[0] ?? "";
function bridge(): Map<string, Set<string>> {
  if (bridgeIndex) return bridgeIndex;
  bridgeIndex = new Map();
  for (const group of BRIDGE) {
    const keys = new Set(group.map(bridgeKey).filter(Boolean));
    for (const k of keys) bridgeIndex.set(k, new Set([...(bridgeIndex.get(k) ?? []), ...keys]));
  }
  return bridgeIndex;
}

export interface KnowledgeHit {
  kind: "instruction" | "faq";
  id: string;
  score: number;
  text: string;
  answerEn?: string;
  answerAr?: string;
  question?: string;
}

/**
 * Finds the staff instruction or FAQ entry that best answers a customer question.
 * Scoring is token overlap after normalisation, stemming and synonym expansion.
 */
export async function retrieveKnowledge(app: App, question: string, sessionKey?: string): Promise<KnowledgeHit | null> {
  const groups = await synonymGroups(app);
  const qTokens = new Set(expandTokens(contentTokens(question), groups, normalizeText(question)).map(stemEn));
  if (qTokens.size === 0) return null;
  // Each word of the question counts once, whether the text has it or its counterpart in the other language.
  const concepts = [...qTokens].map((t) => bridge().get(t) ?? new Set([t]));
  const score = (text: string) => {
    const tokens = new Set(contentTokens(text).map(stemEn));
    if (tokens.size === 0) return 0;
    let hits = 0;
    for (const c of concepts) if ([...c].some((t) => tokens.has(t))) hits++;
    return hits === 0 ? 0 : hits / Math.sqrt(concepts.length) + hits * 0.15;
  };
  let best: KnowledgeHit | null = null;
  for (const f of await activeFaq(app)) {
    const s = Math.max(score(f.question), score(`${f.question} ${f.answerEn} ${f.answerAr}`) * 0.8);
    if (s > (best?.score ?? 0)) best = { kind: "faq", id: f.id, score: s, text: f.question, question: f.question, answerEn: f.answerEn, answerAr: f.answerAr };
  }
  for (const i of await activeInstructions(app, sessionKey)) {
    // Fresh staff instructions win ties against the FAQ: they are the newest word from the store.
    const s = score(i.text) * 1.1;
    if (s > (best?.score ?? 0)) best = { kind: "instruction", id: i.id, score: s, text: i.text };
  }
  return best && best.score >= 0.75 ? best : null;
}
