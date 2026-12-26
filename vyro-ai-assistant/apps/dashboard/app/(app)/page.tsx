import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { OverviewView } from "./overview-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("overview");
  return { title: t("title") };
}

export default function OverviewPage() {
  return <OverviewView />;
}
