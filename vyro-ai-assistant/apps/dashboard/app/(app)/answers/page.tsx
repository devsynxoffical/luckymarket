import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AnswersView } from "./answers-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("answers");
  return { title: t("title") };
}

export default function AnswersPage() {
  return <AnswersView />;
}
