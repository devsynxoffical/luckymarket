import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** "#7B3FF2" to "123 63 242" for CSS variables that Tailwind reads with an alpha value. */
export function hexToRgbChannels(hex: string): string | null {
  const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

export function initials(name: string | null | undefined, fallback = "?"): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-u-nu-latn" : "en", { maximumFractionDigits: 1 }).format(value);
}

export function formatPercent(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-u-nu-latn" : "en", { style: "percent", maximumFractionDigits: 1 }).format(
    Number.isFinite(value) ? value : 0,
  );
}

export function formatDuration(ms: number | null | undefined, locale = "en"): string {
  if (ms === null || ms === undefined) return "-";
  const ar = locale === "ar";
  if (ms < 1000) return `${Math.round(ms)} ${ar ? "مللي ث" : "ms"}`;
  return `${(ms / 1000).toFixed(1)} ${ar ? "ث" : "s"}`;
}

const intlLocale = (locale: string) => (locale === "ar" ? "ar-u-nu-latn" : "en-GB");

export function formatDateTime(iso: string | null | undefined, locale: string): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
}

export function formatDate(iso: string | null | undefined, locale: string): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
}

export function formatTime(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
}

/** Short day label for chart axes: "12 Dec". Accepts "YYYY-MM-DD". */
export function formatDay(date: string, locale: string): string {
  const d = new Date(date.length <= 10 ? `${date}T00:00:00` : date);
  return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short" }).format(d);
}

/** WhatsApp-like list timestamp: time for today, weekday within a week, date otherwise. */
export function formatListTime(iso: string | null | undefined, locale: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return formatTime(iso, locale);
  const diffDays = (now.getTime() - d.getTime()) / 86_400_000;
  if (diffDays < 6) return new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short" }).format(d);
  return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short" }).format(d);
}

/** Value for <input type="datetime-local"> from an ISO string, in the browser time zone. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
