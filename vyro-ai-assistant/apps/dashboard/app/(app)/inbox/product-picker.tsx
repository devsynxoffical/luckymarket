"use client";

/* eslint-disable @next/next/no-img-element */
import * as React from "react";
import { Gem, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { formatMoney, type CatalogProduct } from "@vyro/core/browser";
import { EmptyState, ErrorState, ListSkeleton, useErrorMessage } from "@/components/common/states";
import { useShell } from "@/components/shell/context";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useFetch } from "@/lib/api";

interface ProductsResponse {
  products: CatalogProduct[];
}

export function ProductPicker({ open, onOpenChange, onPick }: { open: boolean; onOpenChange: (open: boolean) => void; onPick: (productId: number) => Promise<void> }) {
  const t = useTranslations("inbox.picker");
  const tc = useTranslations("common");
  const locale = useLocale() as "en" | "ar";
  const { currency } = useShell();
  const errorMessage = useErrorMessage();
  const [query, setQuery] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [sendingId, setSendingId] = React.useState<number | null>(null);

  React.useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(id);
  }, [query]);

  const { data, error, loading, reload } = useFetch<ProductsResponse>(open ? `/products?q=${encodeURIComponent(debounced)}` : null);

  const pick = async (id: number) => {
    setSendingId(id);
    try {
      await onPick(id);
      toast.success(t("sent"));
      onOpenChange(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSendingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" closeLabel={tc("close")}>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="ps-9" />
          </div>
        </DialogHeader>
        <DialogBody className="min-h-[280px] px-3 py-3 sm:px-4">
          {error && !data ? (
            <ErrorState error={error} onRetry={reload} />
          ) : loading && !data ? (
            <ListSkeleton rows={5} className="px-2" />
          ) : !data || data.products.length === 0 ? (
            <EmptyState icon={<Gem />} title={t("empty")} />
          ) : (
            <ul>
              {data.products.slice(0, 40).map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={sendingId !== null}
                    onClick={() => pick(p.id)}
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-start transition-colors hover:bg-primary/[0.06] disabled:opacity-60"
                  >
                    <span className="size-12 shrink-0 overflow-hidden rounded-lg bg-canvas">
                      {p.imageUrl ? <img src={p.imageUrl} alt="" className="size-full object-cover" loading="lazy" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{locale === "ar" && p.nameAr ? p.nameAr : p.name}</span>
                      <span className="tabular block text-xs text-subtle">{formatMoney(p.price, currency, locale)}</span>
                    </span>
                    <Badge tone={p.inStock ? (p.lowStock ? "warn" : "good") : "bad"}>
                      {p.inStock ? (p.lowStock ? t("low", { count: p.stock }) : t("inStock")) : t("out")}
                    </Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
