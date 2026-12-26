"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BookA, ScrollText, Smartphone, Store, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageContainer, PageHeader } from "@/components/common/page";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LogsTab } from "./logs-tab";
import { StoreTab } from "./store-tab";
import { SynonymsTab } from "./synonyms-tab";
import { TeamTab } from "./team-tab";
import { WhatsAppTab } from "./whatsapp-tab";

const TABS = ["store", "whatsapp", "team", "words", "logs"] as const;
type Tab = (typeof TABS)[number];

export function SettingsView() {
  const t = useTranslations("settings");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const raw = params.get("tab");
  const tab: Tab = (TABS as readonly string[]).includes(raw ?? "") ? (raw as Tab) : "store";

  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />
      <Tabs value={tab} onValueChange={(v) => router.replace(`${pathname}?tab=${v}`, { scroll: false })}>
        <TabsList>
          <TabsTrigger value="store">
            <Store />
            {t("tabs.store")}
          </TabsTrigger>
          <TabsTrigger value="whatsapp">
            <Smartphone />
            {t("tabs.whatsapp")}
          </TabsTrigger>
          <TabsTrigger value="team">
            <Users />
            {t("tabs.team")}
          </TabsTrigger>
          <TabsTrigger value="words">
            <BookA />
            {t("tabs.words")}
          </TabsTrigger>
          <TabsTrigger value="logs">
            <ScrollText />
            {t("tabs.logs")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="store">
          <StoreTab />
        </TabsContent>
        <TabsContent value="whatsapp">
          <WhatsAppTab />
        </TabsContent>
        <TabsContent value="team">
          <TeamTab />
        </TabsContent>
        <TabsContent value="words">
          <SynonymsTab />
        </TabsContent>
        <TabsContent value="logs">
          <LogsTab />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
