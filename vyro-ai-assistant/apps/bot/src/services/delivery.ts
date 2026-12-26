import { DateTime } from "luxon";
import { normalizeText, type CatalogProduct, type DeliveryZone } from "@vyro/core";
import { deliveryZones } from "@vyro/db";
import type { App } from "../context.js";
import { getDeliverySettings } from "./settings.js";

let cache: { zones: DeliveryZone[]; at: number } | null = null;

export async function listZones(app: App): Promise<DeliveryZone[]> {
  if (cache && Date.now() - cache.at < 10_000) return cache.zones;
  const rows = await app.db.select().from(deliveryZones);
  const zones = rows
    .map((z) => ({ id: z.id, nameEn: z.nameEn, nameAr: z.nameAr, fee: z.fee, sameDayCutoff: z.sameDayCutoff, supported: z.supported, aliases: z.aliases }))
    .sort((a, b) => Number(b.supported) - Number(a.supported) || a.nameEn.localeCompare(b.nameEn));
  cache = { zones, at: Date.now() };
  return zones;
}

export function invalidateZones(): void {
  cache = null;
}

const strip = (s: string) => normalizeText(s).replace(/^(al|as|ال)\s*/, "").replace(/\s+/g, "");

/** Finds a delivery zone mentioned anywhere in a text, English or Arabic, tolerant of spelling variants. */
export function matchZone(text: string, zones: DeliveryZone[]): DeliveryZone | null {
  const norm = ` ${normalizeText(text)} `;
  const squashed = norm.replace(/\s+/g, "");
  let best: { zone: DeliveryZone; len: number } | null = null;
  for (const zone of zones) {
    for (const name of [zone.nameEn, zone.nameAr, ...zone.aliases]) {
      const n = normalizeText(name);
      if (!n) continue;
      const hit = norm.includes(` ${n} `) || (n.length >= 4 && squashed.includes(strip(name)) && strip(name).length >= 4);
      if (hit && (!best || n.length > best.len)) best = { zone, len: n.length };
    }
  }
  return best?.zone ?? null;
}

export interface DeliveryCheck {
  status: "supported" | "restricted" | "unknown_area";
  area: string;
  areaAr: string;
  fee: number;
  /** ISO date of the earliest possible delivery. */
  earliestDate: string;
  sameDayPossible: boolean;
  sameDayCutoff: string | null;
  /** ISO date the order will be delivered on when a date was requested and is valid. */
  requestedDate: string | null;
  requestedDateOk: boolean;
  eta: string;
  etaAr: string;
  /** Products that cannot be delivered to this area (flowers outside the delivery zones). */
  blockedProductIds: number[];
  supportedAreas: { en: string; ar: string }[];
  note?: string;
}

export function todayIso(app: App): string {
  return DateTime.now().setZone(app.cfg.TIMEZONE).toISODate()!;
}

/**
 * Delivery rules: flowers only inside supported zones (same day before the cutoff),
 * jewellery and gift cards ship everywhere in the country with a flat courier fee.
 */
export async function checkDelivery(app: App, area: string, products: CatalogProduct[], date?: string | null): Promise<DeliveryCheck> {
  const zones = await listZones(app);
  const settings = await getDeliverySettings(app);
  const zone = matchZone(area, zones);
  const now = DateTime.now().setZone(app.cfg.TIMEZONE);
  const today = now.toISODate()!;
  const tomorrow = now.plus({ days: 1 }).toISODate()!;
  const supportedAreas = zones.filter((z) => z.supported).map((z) => ({ en: z.nameEn, ar: z.nameAr }));
  const flowers = products.filter((p) => p.isFlower);
  const onlyDigital = products.length > 0 && products.every((p) => p.isGiftCard);

  if (zone?.supported) {
    const [h, m] = zone.sameDayCutoff.split(":").map(Number);
    const cutoff = now.set({ hour: h, minute: m, second: 0 });
    const sameDayPossible = now < cutoff;
    const earliestDate = sameDayPossible ? today : tomorrow;
    const requestedDateOk = !date || date >= earliestDate;
    return {
      status: "supported",
      area: zone.nameEn,
      areaAr: zone.nameAr,
      fee: onlyDigital ? 0 : zone.fee,
      earliestDate,
      sameDayPossible,
      sameDayCutoff: zone.sameDayCutoff,
      requestedDate: date ? (requestedDateOk ? date : earliestDate) : null,
      requestedDateOk,
      eta: sameDayPossible ? `same day when ordered before ${zone.sameDayCutoff}` : "from tomorrow",
      etaAr: sameDayPossible ? `في نفس اليوم إذا تم الطلب قبل ${zone.sameDayCutoff}` : "من يوم بكرة",
      blockedProductIds: [],
      supportedAreas,
    };
  }

  const base = {
    area: zone?.nameEn ?? area,
    areaAr: zone?.nameAr ?? area,
    fee: onlyDigital ? 0 : settings.nationwideFee,
    earliestDate: tomorrow,
    sameDayPossible: false,
    sameDayCutoff: null,
    requestedDate: date ?? null,
    requestedDateOk: true,
    eta: settings.nationwideEta,
    etaAr: settings.nationwideEtaAr,
    blockedProductIds: flowers.map((p) => p.id),
    supportedAreas,
  };
  if (zone && !zone.supported) {
    return { ...base, status: "restricted", note: "Flowers are not delivered to this area. Jewellery and gift cards ship there by courier." };
  }
  return { ...base, status: "unknown_area", note: "Area not recognised. Ask the customer which of the supported areas is closest, or ship jewellery by courier." };
}
