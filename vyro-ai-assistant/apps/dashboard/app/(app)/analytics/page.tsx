import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AnalyticsView } from "./analytics-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("analytics");
  return { title: t("title") };
}

export default function Page() {
  return <AnalyticsView />;
}
