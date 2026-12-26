/** Arabic text helpers shared by search, the local AI engine and the dashboard. */

const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL = /\u0640/g;

/** Converts Arabic-Indic and Persian digits to ASCII digits. */
export function toAsciiDigits(input: string): string {
  return input
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\u066B/g, ".")
    .replace(/\u066C/g, "");
}

/**
 * Normalises Arabic for matching: removes tashkeel and tatweel, unifies alef forms,
 * alef maqsura to ya, taa marbuta to ha, hamza carriers to their base letter.
 */
export function normalizeArabic(input: string): string {
  return toAsciiDigits(input)
    .replace(TASHKEEL, "")
    .replace(TATWEEL, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627")
    .replace(/\u0649/g, "\u064A")
    .replace(/\u0629/g, "\u0647")
    .replace(/\u0624/g, "\u0648")
    .replace(/\u0626/g, "\u064A")
    .replace(/\u0621/g, "");
}

/** Lowercases, normalises Arabic, strips punctuation, collapses whitespace. */
export function normalizeText(input: string): string {
  return normalizeArabic(input.toLowerCase())
    .replace(/[^\p{L}\p{N}\s.%+-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(input: string): string[] {
  return normalizeText(input)
    .split(" ")
    .map((t) => t.replace(/^[.+-]+|[.+-]+$/g, ""))
    .filter(Boolean);
}

/** Strips the Arabic definite article and common prefixes so "الخاتم" matches "خاتم". */
export function stemArabicToken(token: string): string {
  let t = token;
  if (t.length > 4 && /^(وال|بال|كال|فال)/.test(t)) t = t.slice(3);
  else if (t.length > 3 && /^(ال|لل)/.test(t)) t = t.slice(2);
  if (t.length > 4 && /(ات|ين|ون)$/.test(t)) t = t.slice(0, -2);
  return t;
}

const ARABIC_LETTER = /[\u0600-\u06FF\u0750-\u077F]/g;
const LATIN_LETTER = /[A-Za-z]/g;

import type { Lang } from "./types.js";

/** Detects the main language of a message. Returns null when there are no letters at all. */
export function detectLanguage(input: string): Lang | null {
  const ar = (input.match(ARABIC_LETTER) || []).length;
  const en = (input.match(LATIN_LETTER) || []).length;
  if (ar === 0 && en === 0) return null;
  return ar >= en ? "ar" : "en";
}

export function isRtl(lang: string): boolean {
  return lang === "ar";
}
