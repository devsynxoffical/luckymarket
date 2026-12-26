"use client";

import { useTranslations } from "next-intl";
import { isPhoneNumber } from "@/lib/conversations";

/** Customer name, else the phone number (always left to right), else a label for a website visitor. */
export function CustomerName({ name, phone }: { name: string | null | undefined; phone: string | null | undefined }) {
  const t = useTranslations("common");
  if (name) return <>{name}</>;
  if (isPhoneNumber(phone)) return <span dir="ltr">{phone}</span>;
  return <>{t("webVisitor")}</>;
}
