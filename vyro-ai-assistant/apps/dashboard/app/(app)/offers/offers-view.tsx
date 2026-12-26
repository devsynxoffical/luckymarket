"use client";

import Link from "next/link";
import { CalendarClock, MessageSquareText, Tags } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { OfferView } from "@vyro/core/browser";
import { PageContainer, PageHeader, SectionTitle } from "@/components/common/page";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useFetch } from "@/lib/api";
import { formatDate } from "@/lib/utils";

const KNOWN_TYPES = ["promotion", "buy_x_get_y", "coupons", "gift_card", "loyalty", "promo_code", "next_order_coupons", "ewallet"];

function OfferCard({ offer }: { offer: OfferView }) {
  const t = useTranslations("offers");
  const locale = useLocale();
  return (
    <Card className="flex h-full flex-col px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={offer.active ? "good" : "neutral"}>{offer.active ? t("active") : t("inactive")}</Badge>
        {offer.programType ? (
          <Badge tone="outline">{KNOWN_TYPES.includes(offer.programType) ? t(`types.${offer.programType}`) : offer.programType}</Badge>
        ) : null}
      </div>
      <h3 className="mt-3 font-sans text-[15px] font-semibold tracking-normal" dir="auto">
        {offer.name}
      </h3>
      {offer.description && offer.description !== offer.name ? (
        <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-subtle" dir="auto">
          {offer.description}
        </p>
      ) : null}
      {offer.endsAt ? (
        <p className="mt-auto flex items-center gap-1.5 pt-3 text-xs text-subtle">
          <CalendarClock className="size-3.5" />
          {t("endsAt", { date: formatDate(offer.endsAt, locale) })}
        </p>
      ) : null}
    </Card>
  );
}

export function OffersView() {
  const t = useTranslations("offers");
  const { data, error, loading, reload } = useFetch<{ offers: OfferView[] }>("/offers");
  const odoo = (data?.offers ?? []).filter((o) => o.source === "odoo");
  const staff = (data?.offers ?? []).filter((o) => o.source === "staff");

  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />

      {error && !data ? (
        <Card>
          <ErrorState error={error} onRetry={reload} />
        </Card>
      ) : loading && !data ? (
        <ListSkeleton rows={4} />
      ) : (
        <div className="space-y-10">
          <section>
            <SectionTitle title={t("odoo.title")} description={t("odoo.description")} />
            {odoo.length === 0 ? (
              <Card>
                <EmptyState icon={<Tags />} title={t("odoo.emptyTitle")} description={t("odoo.emptyText")} />
              </Card>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {odoo.map((o) => (
                  <li key={o.id}>
                    <OfferCard offer={o} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <SectionTitle title={t("staff.title")} description={t("staff.description")} />
              <Button asChild variant="outline" size="sm" className="mb-4">
                <Link href="/instructions">
                  <MessageSquareText />
                  {t("staff.manage")}
                </Link>
              </Button>
            </div>
            {staff.length === 0 ? (
              <Card>
                <EmptyState icon={<MessageSquareText />} title={t("staff.emptyTitle")} description={t("staff.emptyText")} />
              </Card>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {staff.map((o) => (
                  <li key={o.id}>
                    <OfferCard offer={o} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </PageContainer>
  );
}
