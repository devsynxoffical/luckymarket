"use client";

import { cn } from "@/lib/utils";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

/** Compact single-choice control used for filters and period switches. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
  label,
}: {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  label?: string;
}) {
  return (
    <div role="tablist" aria-label={label} className={cn("scroll-thin inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-ink/[0.05] p-1", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
              active ? "bg-surface text-ink shadow-sm" : "text-subtle hover:text-ink",
            )}
          >
            {o.label}
            {o.count !== undefined && o.count > 0 ? (
              <span className={cn("tabular rounded-full px-1.5 text-[11px]", active ? "bg-primary/10 text-primary" : "bg-ink/10 text-ink/70")}>{o.count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
