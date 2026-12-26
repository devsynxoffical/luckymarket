"use client";

/* eslint-disable @next/next/no-img-element */
import * as React from "react";
import { ExternalLink, Gem, RefreshCw, Search, Sparkles } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { formatMoney, type CatalogProduct } from "@vyro/core/browser";
import { PageContainer, PageHeader } from "@/components/common/page";
import { Segmented } from "@/components/common/segmented";
import { EmptyState, ErrorState, useErrorMessage } from "@/components/common/states";
import { useShell } from "@/components/shell/context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableWrap, Td, Th, Tr } from "@/components/ui/table";
import { api, useFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";

interface ProductsResponse {
  products: CatalogProduct[];
  categories: string[];
  lastSyncAt: string | null;
  odooUrl: string;
}

type Stock = "all" | "in" | "out";

function StockBadge({ product }: { product: CatalogProduct }) {
  const t = useTranslations("products");
  if (!product.inStock) return <Badge tone="bad">{t("stock.out")}</Badge>;
  if (product.lowStock) return <Badge tone="warn">{t("stock.low", { count: product.stock })}</Badge>;
  return <Badge tone="good">{t("stock.in", { count: product.stock })}</Badge>;
}

export function ProductsView() {
  const t = useTranslations("products");
  const tc = useTranslations("common");
  const locale = useLocale() as "en" | "ar";
  const { currency } = useShell();
  const errorMessage = useErrorMessage();

  const [query, setQuery] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [category, setCategory] = React.useState("");
  const [stock, setStock] = React.useState<Stock>("all");
  const [syncing, setSyncing] = React.useState(false);
  const [selected, setSelected] = React.useState<CatalogProduct | null>(null);

  React.useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);

  const path = `/products?q=${encodeURIComponent(debounced)}&category=${encodeURIComponent(category)}&stock=${stock}`;
  const { data, error, loading, reload } = useFetch<ProductsResponse>(path);

  // Keep the last successful result on screen while a new filter loads.
  const last = React.useRef<ProductsResponse | undefined>(undefined);
  if (data) last.current = data;
  const shown = data ?? last.current;

  const sync = async () => {
    setSyncing(true);
    try {
      const res = await api<{ ok: true; count: number; ms: number }>("/products/sync", { method: "POST" });
      toast.success(t("syncDone", { count: res.count }));
      await reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSyncing(false);
    }
  };

  const name = (p: CatalogProduct) => (locale === "ar" && p.nameAr ? p.nameAr : p.name);
  const otherName = (p: CatalogProduct) => (locale === "ar" ? p.name : p.nameAr);

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <>
            {shown?.odooUrl ? (
              <Button asChild variant="outline">
                <a href={`${shown.odooUrl.replace(/\/$/, "")}/odoo`} target="_blank" rel="noreferrer">
                  <ExternalLink className="rtl:-scale-x-100" />
                  {t("editInOdoo")}
                </a>
              </Button>
            ) : null}
            <Button onClick={sync} loading={syncing}>
              {syncing ? null : <RefreshCw />}
              {t("syncNow")}
            </Button>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="ps-9" />
        </div>
        <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t("category")} className="w-auto min-w-[160px]">
          <option value="">{t("allCategories")}</option>
          {(shown?.categories ?? []).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <Segmented<Stock>
          value={stock}
          onChange={setStock}
          label={t("stock.label")}
          options={[
            { value: "all", label: t("stock.all") },
            { value: "in", label: t("stock.inFilter") },
            { value: "out", label: t("stock.outFilter") },
          ]}
        />
        <p className="ms-auto text-xs text-subtle">
          {shown ? t("count", { count: shown.products.length }) : null}
          {shown?.lastSyncAt ? ` / ${t("lastSync", { date: formatDateTime(shown.lastSyncAt, locale) })}` : null}
        </p>
      </div>

      {error && !shown ? (
        <Card>
          <ErrorState error={error} onRetry={reload} />
        </Card>
      ) : loading && !shown ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[3/4] rounded-2xl" />
          ))}
        </div>
      ) : !shown || shown.products.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Gem />}
            title={debounced || category || stock !== "all" ? t("empty.filteredTitle") : t("empty.title")}
            description={debounced || category || stock !== "all" ? t("empty.filteredText") : t("empty.text")}
            action={
              debounced || category || stock !== "all" ? undefined : (
                <Button onClick={sync} loading={syncing}>
                  {t("syncNow")}
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {shown.products.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => setSelected(p)}
                className="group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface text-start shadow-card transition-shadow hover:shadow-pop"
              >
                <span className="relative block aspect-square w-full overflow-hidden bg-canvas">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt="" loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                  ) : (
                    <span className="flex size-full items-center justify-center text-subtle/50">
                      <Gem className="size-8" />
                    </span>
                  )}
                  {p.aiTranslated ? (
                    <span className="absolute start-2 top-2">
                      <Badge tone="primary" className="bg-surface/95 shadow-sm" title={t("aiTranslatedHint")}>
                        <Sparkles />
                        {t("aiTranslated")}
                      </Badge>
                    </span>
                  ) : null}
                </span>
                <span className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
                  <span className="text-xs text-subtle">{locale === "ar" && p.categoryAr ? p.categoryAr : p.category}</span>
                  <span className="line-clamp-2 text-sm font-medium leading-snug">{name(p)}</span>
                  {otherName(p) ? (
                    <span className="line-clamp-1 text-xs text-subtle">
                      <span dir={locale === "ar" ? "ltr" : "rtl"} lang={locale === "ar" ? "en" : "ar"}>
                        {otherName(p)}
                      </span>
                    </span>
                  ) : null}
                  <span className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                    <span className="tabular text-sm font-semibold">{formatMoney(p.price, currency, locale)}</span>
                    <StockBadge product={p} />
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-6 rounded-xl bg-primary/[0.05] px-4 py-3 text-[13px] leading-relaxed text-ink/80">{t("syncNote")}</p>

      <Dialog open={selected !== null} onOpenChange={(open) => (!open ? setSelected(null) : undefined)}>
        <DialogContent size="lg" closeLabel={tc("close")}>
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>{name(selected)}</DialogTitle>
                <DialogDescription>
                  {locale === "ar" && selected.categoryAr ? selected.categoryAr : selected.category} / {formatMoney(selected.price, currency, locale)}
                </DialogDescription>
              </DialogHeader>
              <DialogBody>
                <div className="grid gap-5 sm:grid-cols-[200px_1fr]">
                  <div className="aspect-square w-full overflow-hidden rounded-2xl bg-canvas sm:w-[200px]">
                    {selected.imageUrl ? <img src={selected.imageUrl} alt="" className="size-full object-cover" /> : null}
                  </div>
                  <div className="min-w-0 space-y-3 text-[13px]">
                    <div className="flex flex-wrap gap-1.5">
                      <StockBadge product={selected} />
                      {selected.aiTranslated ? (
                        <Badge tone="primary">
                          <Sparkles />
                          {t("aiTranslatedHint")}
                        </Badge>
                      ) : null}
                      {selected.isGiftCard ? <Badge tone="outline">{t("giftCard")}</Badge> : null}
                    </div>
                    <Detail label={t("detail.nameEn")} value={selected.name} dir="ltr" />
                    <Detail label={t("detail.nameAr")} value={selected.nameAr} dir="rtl" />
                    <Detail label={t("detail.descriptionEn")} value={selected.description} dir="ltr" />
                    <Detail label={t("detail.descriptionAr")} value={selected.descriptionAr} dir="rtl" />
                    <div className="grid grid-cols-2 gap-3">
                      <Detail label={t("detail.material")} value={selected.material} />
                      <Detail label={t("detail.color")} value={selected.color} />
                      <Detail label={t("detail.size")} value={selected.sizeInfo} />
                      <Detail label={t("detail.occasions")} value={selected.occasions.join(", ")} />
                    </div>
                  </div>
                </div>

                {selected.variants.length > 1 ? (
                  <div className="mt-6">
                    <h3 className="mb-2 text-[13px] font-semibold">{t("detail.variants")}</h3>
                    <TableWrap className="rounded-xl border border-line">
                      <Table className="min-w-[420px]">
                        <thead>
                          <tr>
                            <Th>{t("detail.variant")}</Th>
                            <Th className="text-end">{t("detail.price")}</Th>
                            <Th className="text-end">{t("detail.stock")}</Th>
                          </tr>
                        </thead>
                        <tbody>
                          {selected.variants.map((v) => (
                            <Tr key={v.id}>
                              <Td>{Object.values(v.attributes).join(" / ") || v.name}</Td>
                              <Td className="tabular text-end">{formatMoney(v.price, currency, locale)}</Td>
                              <Td className="tabular text-end">{v.stock}</Td>
                            </Tr>
                          ))}
                        </tbody>
                      </Table>
                    </TableWrap>
                  </div>
                ) : null}

                {selected.url ? (
                  <Button asChild variant="link" className="mt-5">
                    <a href={selected.url} target="_blank" rel="noreferrer">
                      {t("detail.openInStore")}
                      <ExternalLink className="rtl:-scale-x-100" />
                    </a>
                  </Button>
                ) : null}
              </DialogBody>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}

function Detail({ label, value, dir }: { label: string; value: string; dir?: "ltr" | "rtl" }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-[11px] text-subtle">{label}</p>
      <p className="mt-0.5 leading-relaxed" dir={dir ?? "auto"}>
        {value}
      </p>
    </div>
  );
}
