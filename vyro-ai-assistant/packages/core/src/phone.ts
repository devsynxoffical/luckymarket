import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";

/** Normalises any phone input to E.164, or null when it is not a valid number. */
export function normalizePhone(input: string | null | undefined, defaultRegion = "OM"): string | null {
  if (!input) return null;
  let raw = String(input).trim();
  // WhatsApp JIDs look like 96891234567@s.whatsapp.net
  raw = raw.replace(/@.*$/, "").replace(/:\d+$/, "");
  raw = raw.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  if (/^00\d+/.test(raw)) raw = `+${raw.slice(2)}`;
  const parsed = parsePhoneNumberFromString(raw, defaultRegion as CountryCode);
  if (parsed && parsed.isValid()) return parsed.number;
  // A bare international number without the plus sign, as WhatsApp sends it.
  if (/^\d{9,15}$/.test(raw)) {
    const withPlus = parsePhoneNumberFromString(`+${raw}`);
    if (withPlus && withPlus.isValid()) return withPlus.number;
  }
  return null;
}

export function phoneToJid(e164: string): string {
  return `${e164.replace(/^\+/, "")}@s.whatsapp.net`;
}

/** Masks a phone for logs: +968 91** **67 style. */
export function maskPhone(e164: string): string {
  if (e164.length < 7) return "***";
  return `${e164.slice(0, 5)}****${e164.slice(-2)}`;
}
