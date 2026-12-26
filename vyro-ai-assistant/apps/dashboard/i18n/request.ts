import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";

export const LOCALE_COOKIE = "vyro_locale";
export type AppLocale = "en" | "ar";

export default getRequestConfig(async () => {
  const stored = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale: AppLocale = stored === "ar" ? "ar" : "en";
  const messages = (await import(`../messages/${locale}.json`)).default;
  return { locale, messages, timeZone: process.env.TIMEZONE || "Asia/Muscat" };
});
