"use client";

import * as React from "react";
import { BarChart3 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatMoney, type AnalyticsData, type NamedCount } from "@vyro/core/browser";
import { CHART } from "@/components/charts/palette";
import { ChartLegend, TimeBars, TimeLines, type Series } from "@/components/charts/time-charts";
import { BarList } from "@/components/common/bar-list";
import { PageContainer, PageHeader } from "@/components/common/page";
import { Segmented } from "@/components/common/segmented";
import { EmptyState, ErrorState } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableWrap, Td, Th, Tr } from "@/components/ui/table";
import { useFetch } from "@/lib/api";
import { useSocketEvent } from "@/lib/socket";
import { cn, formatNumber, formatPercent } from "@/lib/utils";

type Days = "7" | "14" | "30";

function Panel({
  title,
  description,
  legend,
  children,
  className,
}: {
  title: string;
  description?: string;
  legend?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          {description ? <CardDescription>{description}</CardDescription> : null}
        </div>
        {legend}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function NoData({ text }: { text: string }) {
  return <p className="py-8 text-center text-[13px] text-subtle">{text}</p>;
}

function CountList({ items, empty, color }: { items: NamedCount[]; empty: string; color?: string }) {
  const locale = useLocale();
  if (items.length === 0) return <NoData text={empty} />;
  return (
    <BarList
      color={color}
      items={items.slice(0, 7).map((i, idx) => ({
        key: `${i.name}-${idx}`,
        label: locale === "ar" && i.nameAr ? i.nameAr : i.name,
        value: i.count,
      }))}
      formatValue={(v) => formatNumber(v, locale)}
    />
  );
}

export function AnalyticsView() {
  const t = useTranslations("analytics");
  const locale = useLocale() as "en" | "ar";
  const [days, setDays] = React.useState<Days>("7");
  const { data, error, loading, reload } = useFetch<AnalyticsData>(`/analytics?days=${days}`);

  // Keep the previous period on screen while the next one loads.
  const last = React.useRef<AnalyticsData | undefined>(undefined);
  if (data) last.current = data;
  const shown = data ?? last.current;

  // New activity during the demo should show up without a manual refresh.
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  useSocketEvent("message:new", () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void reload(), 4000);
  });
  React.useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const n = (v: number) => formatNumber(v, locale);

  const channelSeries: Series[] = [
    { key: "whatsapp", label: t("channels.whatsapp"), color: CHART.whatsapp },
    { key: "webchat", label: t("channels.webchat"), color: CHART.webchat },
    { key: "instagram", label: t("channels.instagram"), color: CHART.instagram },
  ];
  const sentimentSeries: Series[] = [
    { key: "positive", label: t("sentiment.positive"), color: CHART.positive },
    { key: "neutral", label: t("sentiment.neutral"), color: CHART.neutral },
    { key: "negative", label: t("sentiment.negative"), color: CHART.negative },
  ];
  const tokenSeries: Series[] = [
    { key: "tokensIn", label: t("cost.tokensIn"), color: CHART.primary },
    { key: "tokensOut", label: t("cost.tokensOut"), color: CHART.secondary },
  ];

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Segmented<Days>
            value={days}
            onChange={setDays}
            label={t("period.label")}
            options={[
              { value: "7", label: t("period.d7") },
              { value: "14", label: t("period.d14") },
              { value: "30", label: t("period.d30") },
            ]}
          />
        }
      />

      {error && !shown ? (
        <Card>
          <ErrorState error={error} onRetry={reload} />
        </Card>
      ) : !shown ? (
        <div className="space-y-6" aria-busy="true">
          <Skeleton className="h-24 rounded-2xl" />
          <div className="grid gap-6 xl:grid-cols-3">
            <Skeleton className="h-[340px] rounded-2xl xl:col-span-2" />
            <Skeleton className="h-[340px] rounded-2xl" />
          </div>
          <Skeleton className="h-[300px] rounded-2xl" />
        </div>
      ) : shown.totals.messages === 0 && shown.totals.conversations === 0 ? (
        <Card>
          <EmptyState icon={<BarChart3 />} title={t("empty.title")} description={t("empty.text")} />
        </Card>
      ) : (
        <div className={cn("space-y-6 transition-opacity", loading && "opacity-60")}>
          {/* Totals */}
          <Card className="overflow-hidden">
            <dl className="-mb-px -me-px grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
              {[
                { key: "messages", value: n(shown.totals.messages) },
                { key: "conversations", value: n(shown.totals.conversations) },
                { key: "orders", value: n(shown.totals.orders) },
                { key: "paidOrders", value: n(shown.totals.paidOrders) },
                { key: "revenue", value: formatMoney(shown.totals.revenue, shown.currency, locale) },
              ].map((item) => (
                <div key={item.key} className="border-b border-e border-line px-5 py-4 sm:px-6">
                  <dt className="text-xs text-subtle">{t(`totals.${item.key}`)}</dt>
                  <dd className="tabular mt-1.5 font-display text-[22px] font-semibold leading-none sm:text-2xl">{item.value}</dd>
                </div>
              ))}
            </dl>
          </Card>

          {/* Volume and funnel */}
          <div className="grid gap-6 xl:grid-cols-3">
            <Panel className="xl:col-span-2" title={t("messages.title")} description={t("messages.description")} legend={<ChartLegend series={channelSeries} />}>
              <TimeBars data={shown.messagesOverTime} series={channelSeries} height={300} totalLabel={t("messages.total")} />
            </Panel>
            <Panel title={t("funnel.title")} description={t("funnel.description")}>
              <Funnel stages={shown.funnel} />
            </Panel>
          </div>

          <Panel title={t("conversations.title")} description={t("conversations.description")}>
            <TimeLines data={shown.messagesOverTime} height={200} series={[{ key: "conversations", label: t("conversations.series"), color: CHART.primary }]} />
          </Panel>

          {/* Products */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Panel title={t("products.asked")} description={t("products.askedHint")}>
              <CountList items={shown.topAsked} empty={t("noData")} />
            </Panel>
            <Panel title={t("products.recommended")} description={t("products.recommendedHint")}>
              <CountList items={shown.topRecommended} empty={t("noData")} color={CHART.secondary} />
            </Panel>
            <Panel title={t("products.outOfStock")} description={t("products.outOfStockHint")}>
              <CountList items={shown.outOfStockAsked} empty={t("products.outOfStockEmpty")} color={CHART.negative} />
            </Panel>
          </div>

          {/* Customers */}
          <div className="grid gap-6 xl:grid-cols-3">
            <Panel title={t("customers.title")} description={t("customers.description")}>
              <NewVsReturning newCustomers={shown.customers.newCustomers} returning={shown.customers.returning} />
            </Panel>
            <Card className="overflow-hidden xl:col-span-2">
              <CardHeader className="pb-3">
                <div>
                  <CardTitle>{t("customers.topTitle")}</CardTitle>
                  <CardDescription>{t("customers.topHint")}</CardDescription>
                </div>
              </CardHeader>
              {shown.customers.top.length === 0 ? (
                <NoData text={t("customers.topEmpty")} />
              ) : (
                <TableWrap>
                  <Table className="min-w-[440px]">
                    <thead>
                      <tr>
                        <Th>{t("customers.cols.customer")}</Th>
                        <Th className="text-end">{t("customers.cols.orders")}</Th>
                        <Th className="text-end">{t("customers.cols.revenue")}</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.customers.top.map((c) => (
                        <Tr key={c.phone}>
                          <Td>
                            <span className="block font-medium">{c.name || <span dir="ltr">{c.phone}</span>}</span>
                            {c.name ? (
                              <span className="block text-xs text-subtle">
                                <span dir="ltr">{c.phone}</span>
                              </span>
                            ) : null}
                          </Td>
                          <Td className="tabular text-end">{n(c.orders)}</Td>
                          <Td className="tabular text-end font-medium">{formatMoney(c.revenue, shown.currency, locale)}</Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              )}
            </Card>
          </div>

          {/* Why customers did not buy */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>{t("obstacles.title")}</CardTitle>
                <CardDescription>{t("obstacles.description")}</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-8 md:grid-cols-2 md:gap-0 md:divide-x md:divide-line rtl:md:divide-x-reverse">
                <div className="md:pe-8">
                  <p className="mb-1 flex items-center gap-2 text-[13px] font-semibold">
                    <Badge tone="good">{t("obstacles.confirmed")}</Badge>
                  </p>
                  <p className="mb-4 text-xs text-subtle">{t("obstacles.confirmedHint")}</p>
                  <CountList items={shown.obstacles.confirmed} empty={t("obstacles.empty")} />
                </div>
                <div className="md:ps-8">
                  <p className="mb-1 flex items-center gap-2 text-[13px] font-semibold">
                    <Badge tone="warn">{t("obstacles.possible")}</Badge>
                  </p>
                  <p className="mb-4 text-xs text-subtle">{t("obstacles.possibleHint")}</p>
                  <CountList
                    items={shown.obstacles.possible}
                    empty={t("obstacles.empty")}
                    color="repeating-linear-gradient(135deg, rgb(123 63 242 / 0.75) 0 6px, rgb(123 63 242 / 0.4) 6px 10px)"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Complaints and sentiment */}
          <div className="grid gap-6 xl:grid-cols-3">
            <Panel title={t("complaints.title")} description={t("complaints.description")}>
              <CountList items={shown.complaintsByCategory} empty={t("complaints.empty")} color={CHART.negative} />
            </Panel>
            <Panel className="xl:col-span-2" title={t("sentiment.title")} description={t("sentiment.description")} legend={<ChartLegend series={sentimentSeries} />}>
              <TimeBars data={shown.sentimentTrend} series={sentimentSeries} height={220} totalLabel={t("messages.total")} />
            </Panel>
          </div>

          {/* AI cost */}
          <Panel
            title={t("cost.title")}
            description={t("cost.description")}
            legend={
              <div className="flex flex-col items-end gap-1.5">
                <ChartLegend series={tokenSeries} />
                <p className="tabular text-xs text-subtle">
                  {t("cost.total", { cost: `$${shown.aiCost.reduce((a, d) => a + d.costUsd, 0).toFixed(2)}` })}
                </p>
              </div>
            }
          >
            {shown.aiCost.every((d) => d.tokensIn + d.tokensOut === 0) ? (
              <NoData text={t("cost.empty")} />
            ) : (
              <TimeBars
                data={shown.aiCost}
                series={tokenSeries}
                height={200}
                totalLabel={t("cost.tokens")}
                tooltipExtra={(row) => [{ label: t("cost.cost"), value: `$${row.costUsd.toFixed(3)}` }]}
              />
            )}
          </Panel>
        </div>
      )}
    </PageContainer>
  );
}

/** Conversion funnel: each stage as a bar relative to the first stage, with the step conversion. */
function Funnel({ stages }: { stages: AnalyticsData["funnel"] }) {
  const t = useTranslations("analytics.funnel");
  const locale = useLocale();
  const top = Math.max(1, stages[0]?.count ?? 0);
  if (stages.length === 0 || stages[0].count === 0) return <NoData text={t("empty")} />;
  return (
    <ol className="space-y-3.5">
      {stages.map((s, i) => {
        const prev = i > 0 ? stages[i - 1].count : null;
        const step = prev ? s.count / prev : null;
        return (
          <li key={s.stage}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="min-w-0">{t(`stages.${s.stage}`)}</span>
              <span className="tabular shrink-0 font-semibold">{formatNumber(s.count, locale)}</span>
            </div>
            <div className="h-6 overflow-hidden rounded-lg bg-ink/[0.05]">
              <div
                className="h-full rounded-lg"
                style={{ width: `${Math.max(1.5, (s.count / top) * 100)}%`, background: CHART.primary, opacity: 1 - i * 0.14 }}
              />
            </div>
            {step !== null ? <p className="tabular mt-1 text-[11px] text-subtle">{t("ofPrevious", { percent: formatPercent(step, locale) })}</p> : null}
          </li>
        );
      })}
    </ol>
  );
}

function NewVsReturning({ newCustomers, returning }: { newCustomers: number; returning: number }) {
  const t = useTranslations("analytics.customers");
  const locale = useLocale();
  const total = newCustomers + returning;
  if (total === 0) return <NoData text={t("empty")} />;
  const share = newCustomers / total;
  return (
    <div>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full">
        {newCustomers > 0 ? <div className="h-full rounded-s-full" style={{ width: `${share * 100}%`, background: CHART.primary }} /> : null}
        {returning > 0 ? <div className="h-full flex-1 rounded-e-full" style={{ background: CHART.secondary }} /> : null}
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-4">
        <div>
          <dt className="flex items-center gap-1.5 text-xs text-subtle">
            <span className="size-2.5 rounded-[3px]" style={{ background: CHART.primary }} />
            {t("new")}
          </dt>
          <dd className="tabular mt-1 font-display text-2xl font-semibold">{formatNumber(newCustomers, locale)}</dd>
          <dd className="tabular text-xs text-subtle">{formatPercent(share, locale)}</dd>
        </div>
        <div>
          <dt className="flex items-center gap-1.5 text-xs text-subtle">
            <span className="size-2.5 rounded-[3px]" style={{ background: CHART.secondary }} />
            {t("returning")}
          </dt>
          <dd className="tabular mt-1 font-display text-2xl font-semibold">{formatNumber(returning, locale)}</dd>
          <dd className="tabular text-xs text-subtle">{formatPercent(1 - share, locale)}</dd>
        </div>
      </dl>
    </div>
  );
}
