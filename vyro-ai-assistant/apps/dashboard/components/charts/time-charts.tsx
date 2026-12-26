"use client";

import * as React from "react";
import { useLocale } from "next-intl";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn, formatDay, formatNumber } from "@/lib/utils";
import { CHART } from "./palette";

export interface Series {
  key: string;
  label: string;
  color: string;
}

interface CommonProps<T> {
  data: T[];
  series: Series[];
  height?: number;
  formatValue?: (value: number, key: string) => string;
  /** Extra rows for the tooltip, for example a cost that is not plotted. */
  tooltipExtra?: (row: T) => { label: string; value: string }[];
  showTotal?: boolean;
  totalLabel?: string;
  className?: string;
}

export function ChartLegend({ series, className }: { series: Series[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-subtle", className)}>
      {series.map((s) => (
        <li key={s.key} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: s.color }} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

function TooltipCard<T extends { date: string }>({
  active,
  payload,
  series,
  formatValue,
  tooltipExtra,
  showTotal,
  totalLabel,
  locale,
}: {
  active?: boolean;
  payload?: { payload: T }[];
  series: Series[];
  formatValue: (value: number, key: string) => string;
  tooltipExtra?: (row: T) => { label: string; value: string }[];
  showTotal?: boolean;
  totalLabel?: string;
  locale: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  const values = series.map((s) => Number((row as Record<string, unknown>)[s.key] ?? 0));
  const total = values.reduce((a, b) => a + b, 0);
  return (
    <div dir={locale === "ar" ? "rtl" : "ltr"} className="min-w-[150px] rounded-xl border border-line bg-surface px-3 py-2.5 text-xs shadow-pop">
      <p className="mb-1.5 font-medium text-ink">{formatDay(row.date, locale)}</p>
      <ul className="space-y-1">
        {series.map((s, i) => (
          <li key={s.key} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-subtle">
              <span className="size-2 rounded-[2px]" style={{ background: s.color }} />
              {s.label}
            </span>
            <span className="tabular font-medium text-ink">{formatValue(values[i], s.key)}</span>
          </li>
        ))}
        {showTotal && series.length > 1 ? (
          <li className="flex items-center justify-between gap-4 border-t border-line pt-1">
            <span className="text-subtle">{totalLabel}</span>
            <span className="tabular font-medium text-ink">{formatValue(total, "total")}</span>
          </li>
        ) : null}
        {tooltipExtra?.(row).map((e) => (
          <li key={e.label} className="flex items-center justify-between gap-4">
            <span className="text-subtle">{e.label}</span>
            <span className="tabular font-medium text-ink">{e.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function useAxis(locale: string, count: number) {
  const rtl = locale === "ar";
  return {
    rtl,
    x: {
      dataKey: "date",
      reversed: rtl,
      tickLine: false,
      axisLine: { stroke: CHART.grid },
      tick: { fill: CHART.axis, fontSize: 11 },
      tickFormatter: (d: string) => formatDay(d, locale),
      minTickGap: 24,
      interval: (count > 16 ? "preserveStartEnd" : "preserveEnd") as "preserveStartEnd" | "preserveEnd",
      tickMargin: 8,
    },
    y: {
      orientation: (rtl ? "right" : "left") as "right" | "left",
      tickLine: false,
      axisLine: false,
      tick: { fill: CHART.axis, fontSize: 11 },
      width: 36,
      allowDecimals: false,
      // Compact ticks (12K, 1.5M) in both languages: the Arabic long form does not fit the axis width.
      tickFormatter: (v: number) =>
        Math.abs(v) >= 10000
          ? new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(v)
          : formatNumber(v, locale),
    },
  };
}

/** Bars over time. Several series are stacked, with a thin surface gap between segments. */
export function TimeBars<T extends { date: string }>({
  data,
  series,
  height = 260,
  formatValue,
  tooltipExtra,
  showTotal = true,
  totalLabel,
  className,
}: CommonProps<T>) {
  const locale = useLocale();
  const axis = useAxis(locale, data.length);
  const fmt = formatValue ?? ((v: number) => formatNumber(v, locale));
  return (
    <div dir="ltr" className={cn("w-full", className)} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: axis.rtl ? 0 : 8, left: axis.rtl ? 8 : 0, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis {...axis.x} />
          <YAxis {...axis.y} />
          <Tooltip
            cursor={{ fill: "rgb(123 63 242 / 0.06)" }}
            content={(props) => (
              <TooltipCard
                active={props.active}
                payload={props.payload as unknown as { payload: T }[]}
                series={series}
                formatValue={fmt}
                tooltipExtra={tooltipExtra}
                showTotal={showTotal}
                totalLabel={totalLabel}
                locale={locale}
              />
            )}
          />
          {series.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              stackId="a"
              fill={s.color}
              stroke="#fff"
              strokeWidth={series.length > 1 ? 1 : 0}
              radius={i === series.length - 1 ? [4, 4, 0, 0] : 0}
              maxBarSize={28}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Lines over time on one shared axis. */
export function TimeLines<T extends { date: string }>({ data, series, height = 240, formatValue, tooltipExtra, className }: CommonProps<T>) {
  const locale = useLocale();
  const axis = useAxis(locale, data.length);
  const fmt = formatValue ?? ((v: number) => formatNumber(v, locale));
  return (
    <div dir="ltr" className={cn("w-full", className)} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: axis.rtl ? 0 : 12, left: axis.rtl ? 12 : 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis {...axis.x} />
          <YAxis {...axis.y} />
          <Tooltip
            cursor={{ stroke: CHART.axis, strokeDasharray: "3 3" }}
            content={(props) => (
              <TooltipCard
                active={props.active}
                payload={props.payload as unknown as { payload: T }[]}
                series={series}
                formatValue={fmt}
                tooltipExtra={tooltipExtra}
                locale={locale}
              />
            )}
          />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              stroke={s.color}
              strokeWidth={2}
              dot={data.length <= 14 ? { r: 2.5, fill: s.color, strokeWidth: 0 } : false}
              activeDot={{ r: 4.5, stroke: "#fff", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
