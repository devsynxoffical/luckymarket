import { cn } from "@/lib/utils";

export interface BarListItem {
  key: string;
  label: string;
  value: number;
  hint?: string;
}

/**
 * Ranked horizontal bars drawn in HTML: one hue, value printed beside each bar.
 * Works in LTR and RTL without any chart library.
 */
export function BarList({
  items,
  formatValue = (v) => String(v),
  color = "rgb(var(--primary))",
  className,
}: {
  items: BarListItem[];
  formatValue?: (value: number) => string;
  color?: string;
  className?: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className={cn("space-y-3", className)}>
      {items.map((item) => (
        <li key={item.key}>
          <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate" title={item.label}>
              {item.label}
            </span>
            <span className="tabular shrink-0 font-medium">
              {formatValue(item.value)}
              {item.hint ? <span className="ms-1.5 font-normal text-subtle">{item.hint}</span> : null}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-ink/[0.06]">
            <div className="h-full rounded-full" style={{ width: `${Math.max(2, (item.value / max) * 100)}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
