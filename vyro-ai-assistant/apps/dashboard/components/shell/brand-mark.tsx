/* eslint-disable @next/next/no-img-element */
import type { Branding } from "@vyro/core/browser";
import { cn } from "@/lib/utils";

/** Store logo when one is configured, otherwise a gradient tile with the store initial. */
export function BrandMark({ branding, className }: { branding: Branding; className?: string }) {
  if (branding.logoUrl) {
    return <img src={branding.logoUrl} alt="" className={cn("size-9 rounded-xl object-contain", className)} />;
  }
  const letter = (branding.storeName.trim()[0] ?? "V").toUpperCase();
  return (
    <span aria-hidden className={cn("inline-flex size-9 items-center justify-center rounded-xl bg-brand font-display text-base font-bold text-white", className)}>
      {letter}
    </span>
  );
}
