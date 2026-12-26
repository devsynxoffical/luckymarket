"use client";

import Link from "next/link";
import { ArrowUpRight, BadgeCheck, Bot, ChevronRight, Inbox, PackageSearch, Smartphone } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatMoney, type OverviewData, type OverviewPeriod } from "@vyro/core/browser";
import { ChartLegend, TimeBars, TimeLines } from "@/components/charts/time-charts";
import { CHART } from "@/components/charts/palette";
import { Avatar } from "@/components/common/avatar";
import { BarList } from "@/components/common/bar-list";
import { useCategoryLabel } from "@/components/common/category";
import { PageContainer, PageHeader } from "@/components/common/page";
import { CustomerName } from "@/components/common/customer-name";
import { EmptyState, ErrorState } from "@/components/common/states";
import { useShell } from "@/components/shell/context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useFetch } from "@/lib/api";
import { useSocketEvent } from "@/lib/socket";
import { formatDateTime, formatDuration, formatNumber, formatPercent } from "@/lib/utils";

export function OverviewView() {
  const t = useTranslations("overview");
  const tw = useTranslations("whatsapp");
  const categoryLabel = useCategoryLabel();
  const locale = useLocale() as "en" | "ar";
  const { user } = useShell();
  const { data, error, loading, reload } = useFetch<OverviewData>("/overview");

  useSocketEvent("handover:new", () => void reload());
  useSocketEvent("whatsapp:status", () => void reload());

  const firstName = user.name.split(" ")[0];

  return (
    <PageContainer>
      <PageHeader
        title={t("greeting", { name: firstName })}
        description={t("description")}
        actions={
          <Button asChild variant="outline">
            <Link href="/inbox">
              <Inbox />
              {t("openInbox")}
            </Link>
          </Button>
        }
      />

      {error && !data ? (
        <Card>
          <ErrorState error={error} onRetry={reload} />
        </Card>
      ) : loading || !data ? (
        <OverviewSkeleton />
      ) : (
        <div className="space-y-6">
          <MetricBand today={data.today} week={data.last7Days} currency={data.currency} />

          <div className="grid gap-6 xl:grid-cols-3">
            <Card className="xl:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>{t("activity.title")}</CardTitle>
                  <CardDescription>{t("activity.description")}</CardDescription>
                </div>
                <ChartLegend
                  series={[
                    { key: "conversations", label: t("activity.conversations"), color: CHART.primary },
                    { key: "orders", label: t("activity.orders"), color: CHART.webchat },
                  ]}
                />
              </CardHeader>
              <CardContent>
                {data.daily.length === 0 ? (
                  <EmptyState title={t("activity.empty")} className="py-10" />
                ) : (
                  <TimeLines
                    data={data.daily}
                    series={[
                      { key: "conversations", label: t("activity.conversations"), color: CHART.primary },
                      { key: "orders", label: t("activity.orders"), color: CHART.webchat },
                    ]}
                    tooltipExtra={(row) => [{ label: t("metrics.botRevenue"), value: formatMoney(row.revenue, data.currency, locale) }]}
                  />
                )}
              </CardContent>
            </Card>

            <Card className="flex flex-col">
              <CardHeader>
                <div>
                  <CardTitle>{t("handovers.title")}</CardTitle>
                  <CardDescription>{t("handovers.description")}</CardDescription>
                </div>
                {data.openHandovers.length > 0 ? <Badge tone="bad">{data.openHandovers.length}</Badge> : null}
              </CardHeader>
              <CardContent className="flex-1 px-2 sm:px-3">
                {data.openHandovers.length === 0 ? (
                  <EmptyState icon={<BadgeCheck />} title={t("handovers.emptyTitle")} description={t("handovers.emptyText")} className="py-8" />
                ) : (
                  <ul>
                    {data.openHandovers.slice(0, 6).map((h) => (
                      <li key={h.id}>
                        <Link
                          href={`/inbox?c=${h.conversationId}`}
                          className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-primary/[0.05]"
                        >
                          <Avatar name={h.customerName} seed={h.conversationId} className="size-9" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">
                              <CustomerName name={h.customerName} phone={h.customerPhone} />
                            </span>
                            <span className="mt-0.5 block truncate text-xs text-subtle" dir="auto">
                              {h.reason}
                            </span>
                            <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                              <Badge tone="warn">{categoryLabel(h.category)}</Badge>
                              <span className="text-[11px] text-subtle/80">{formatDateTime(h.createdAt, locale)}</span>
                            </span>
                          </span>
                          <ChevronRight className="size-4 shrink-0 text-subtle rtl:-scale-x-100" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t("topAsked.title")}</CardTitle>
                  <CardDescription>{t("topAsked.description")}</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {data.topAskedProducts.length === 0 ? (
                  <EmptyState icon={<PackageSearch />} title={t("topAsked.empty")} className="py-8" />
                ) : (
                  <BarList
                    items={data.topAskedProducts.slice(0, 6).map((p) => ({
                      key: String(p.productId),
                      label: locale === "ar" && p.nameAr ? p.nameAr : p.name,
                      value: p.count,
                    }))}
                    formatValue={(v) => formatNumber(v, locale)}
                  />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t("revenue.title")}</CardTitle>
                  <CardDescription>{t("revenue.description")}</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {data.daily.every((d) => d.revenue === 0) ? (
                  <EmptyState title={t("revenue.empty")} className="py-8" />
                ) : (
                  <TimeBars
                    data={data.daily}
                    height={190}
                    series={[{ key: "revenue", label: t("metrics.botRevenue"), color: CHART.primary }]}
                    formatValue={(v) => formatMoney(v, data.currency, locale)}
                  />
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <StatusTile
              icon={<Smartphone />}
              title={t("status.whatsapp")}
              value={tw(`state.${data.whatsapp.state}`)}
              tone={data.whatsapp.state === "connected" ? "good" : data.whatsapp.state === "disabled" ? "neutral" : "warn"}
              detail={
                data.whatsapp.state === "connected" && data.whatsapp.phone
                  ? data.whatsapp.phone
                  : t("status.automatedToday", { sent: data.whatsapp.sentToday, limit: data.whatsapp.dailyLimit })
              }
              href={user.role === "admin" ? "/settings?tab=whatsapp" : undefined}
              linkLabel={t("status.manage")}
            />
            <StatusTile icon={<Bot />} title={t("status.assistant")} value={t("status.assistantOn")} tone="good" detail={t("status.engine", { provider: data.aiProvider })} />
          </div>
        </div>
      )}
    </PageContainer>
  );
}

function MetricBand({ today, week, currency }: { today: OverviewPeriod; week: OverviewPeriod; currency: string }) {
  const t = useTranslations("overview");
  const locale = useLocale() as "en" | "ar";
  const n = (v: number) => formatNumber(v, locale);
  const rows: { key: string; today: string; week: string }[] = [
    { key: "conversations", today: n(today.conversations), week: n(week.conversations) },
    { key: "uniqueCustomers", today: n(today.uniqueCustomers), week: n(week.uniqueCustomers) },
    { key: "botOrders", today: n(today.botOrders), week: n(week.botOrders) },
    { key: "botRevenue", today: formatMoney(today.botRevenue, currency, locale), week: formatMoney(week.botRevenue, currency, locale) },
    { key: "conversionRate", today: formatPercent(today.conversionRate, locale), week: formatPercent(week.conversionRate, locale) },
    { key: "handovers", today: n(today.handovers), week: n(week.handovers) },
    { key: "avgReply", today: formatDuration(today.avgReplyMs, locale), week: formatDuration(week.avgReplyMs, locale) },
  ];
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-5 py-3 sm:px-6">
        <p className="text-sm font-medium">{t("band.today")}</p>
        <p className="text-xs text-subtle">{t("band.compare")}</p>
      </div>
      <dl className="-mb-px -me-px grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
        {rows.map((r) => (
          <div key={r.key} className="border-b border-e border-line px-5 py-4 sm:px-6">
            <dt className="text-xs text-subtle">{t(`metrics.${r.key}`)}</dt>
            <dd className="tabular mt-1.5 font-display text-[19px] font-semibold leading-tight sm:text-2xl sm:leading-none">{r.today}</dd>
            <dd className="tabular mt-2 text-xs text-subtle">
              {t("band.week")} <span className="font-medium text-ink/80">{r.week}</span>
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function StatusTile({
  icon,
  title,
  value,
  detail,
  tone,
  href,
  linkLabel,
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
  detail: string;
  tone: "good" | "warn" | "neutral";
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-4 rounded-2xl border border-line bg-surface px-5 py-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/[0.08] text-primary [&_svg]:size-5">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-subtle">{title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm font-medium">
          <Badge tone={tone === "neutral" ? "neutral" : tone}>{value}</Badge>
          <span className="truncate text-xs font-normal text-subtle" dir="auto">
            {detail}
          </span>
        </p>
      </div>
      {href ? (
        <Button asChild variant="ghost" size="sm" className="shrink-0">
          <Link href={href}>
            {linkLabel}
            <ArrowUpRight className="rtl:-scale-x-100" />
          </Link>
        </Button>
      ) : null}
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <Skeleton className="h-[150px] w-full rounded-2xl" />
      <div className="grid gap-6 xl:grid-cols-3">
        <Skeleton className="h-[340px] rounded-2xl xl:col-span-2" />
        <Skeleton className="h-[340px] rounded-2xl" />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-[260px] rounded-2xl" />
        <Skeleton className="h-[260px] rounded-2xl" />
      </div>
    </div>
  );
}
