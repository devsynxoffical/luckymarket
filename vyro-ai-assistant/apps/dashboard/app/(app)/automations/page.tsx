import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AutomationsView } from "./automations-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("automations");
  return { title: t("title") };
}

export default function Page() {
  return <AutomationsView />;
}
