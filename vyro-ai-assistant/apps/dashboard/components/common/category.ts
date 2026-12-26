"use client";

import { useTranslations } from "next-intl";
import { humanize } from "@/lib/conversations";

/** Label for a handover category from the assistant, with a readable fallback for unknown ones. */
export function useCategoryLabel() {
  const t = useTranslations("handover.categories");
  return (category: string) => (t.has(category) ? t(category) : humanize(category));
}
