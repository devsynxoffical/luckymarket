const DECIMALS: Record<string, number> = {
  OMR: 3, KWD: 3, BHD: 3, JOD: 3, TND: 3,
  AED: 2, SAR: 2, QAR: 2, USD: 2, EUR: 2, GBP: 2, EGP: 2,
};

const SYMBOL_AR: Record<string, string> = {
  OMR: "ر.ع.", KWD: "د.ك", BHD: "د.ب", AED: "د.إ", SAR: "ر.س", QAR: "ر.ق", USD: "$", EUR: "€", EGP: "ج.م",
};

export function currencyDecimals(currency: string): number {
  return DECIMALS[currency.toUpperCase()] ?? 2;
}

export function roundMoney(amount: number, currency: string): number {
  const f = 10 ** currencyDecimals(currency);
  return Math.round((amount + Number.EPSILON) * f) / f;
}

/** "12.500 OMR" in English, "12.500 ر.ع." in Arabic. Always the full decimals of the currency. */
export function formatMoney(amount: number, currency: string, lang: "en" | "ar" = "en"): string {
  const code = currency.toUpperCase();
  const fixed = roundMoney(amount, code).toFixed(currencyDecimals(code));
  if (lang === "ar") return `${fixed} ${SYMBOL_AR[code] ?? code}`;
  return `${fixed} ${code}`;
}
