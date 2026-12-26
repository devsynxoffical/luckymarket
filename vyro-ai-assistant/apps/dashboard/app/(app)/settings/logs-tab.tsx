"use client";

import * as React from "react";
import { Download, RefreshCw, ScrollText, ShieldCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { AuditEntry } from "@vyro/core/browser";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableWrap, Td, Th, Tr } from "@/components/ui/table";
import { useFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";

/** "instruction.create" -> "Instruction create": readable without a fixed list of action names. */
function readableAction(action: string) {
  const text = action.replace(/[._:-]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function summarize(data: unknown): string {
  if (data === null || data === undefined || data === "") return "";
  if (typeof data === "string") return data;
  if (typeof data !== "object") return String(data);
  const entries = Object.entries(data as Record<string, unknown>).filter(([, v]) => v !== null && v !== undefined && v !== "");
  return entries
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
    .join(", ");
}

export function LogsTab() {
  const t = useTranslations("settings.logs");
  const locale = useLocale();
  const { data, error, loading, reload } = useFetch<AuditEntry[]>("/audit-log?limit=100");

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t("export.title")}</CardTitle>
              <CardDescription>{t("export.description")}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <a href="/api/bot/export/conversations.csv" download>
                <Download />
                {t("export.button")}
              </a>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t("privacy.title")}</CardTitle>
              <CardDescription>{t("privacy.description")}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <p className="flex items-start gap-3 text-[13px] leading-relaxed text-subtle">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-good" />
              {t("privacy.text")}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader>
          <div>
            <CardTitle>{t("audit.title")}</CardTitle>
            <CardDescription>{t("audit.description")}</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => void reload()} loading={loading && !!data}>
            {loading && data ? null : <RefreshCw />}
            {t("audit.refresh")}
          </Button>
        </CardHeader>
        {error && !data ? (
          <ErrorState error={error} onRetry={reload} />
        ) : loading && !data ? (
          <div className="px-6 pb-6">
            <ListSkeleton rows={5} />
          </div>
        ) : !data || data.length === 0 ? (
          <EmptyState icon={<ScrollText />} title={t("audit.emptyTitle")} description={t("audit.emptyText")} />
        ) : (
          <TableWrap className="max-h-[560px] overflow-y-auto">
            <Table className="min-w-[680px]">
              <thead className="sticky top-0 z-10 bg-surface">
                <tr>
                  <Th>{t("audit.cols.when")}</Th>
                  <Th>{t("audit.cols.who")}</Th>
                  <Th>{t("audit.cols.action")}</Th>
                  <Th>{t("audit.cols.details")}</Th>
                </tr>
              </thead>
              <tbody>
                {data.map((e) => {
                  const details = [e.target, summarize(e.data)].filter(Boolean).join(" / ");
                  return (
                    <Tr key={e.id}>
                      <Td className="whitespace-nowrap text-xs text-subtle">{formatDateTime(e.createdAt, locale)}</Td>
                      <Td className="whitespace-nowrap">{e.userName ?? t("audit.system")}</Td>
                      <Td className="whitespace-nowrap font-medium rtl:text-right" dir="ltr">
                        {readableAction(e.action)}
                      </Td>
                      <Td className="max-w-[360px]">
                        <span className="line-clamp-2 break-words text-xs text-subtle" dir="auto" title={details}>
                          {details || "-"}
                        </span>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
          </TableWrap>
        )}
      </Card>
    </div>
  );
}
