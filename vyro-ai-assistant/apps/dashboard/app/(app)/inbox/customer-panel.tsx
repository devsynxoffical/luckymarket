"use client";

import * as React from "react";
import { Cake, Languages, Mail, Phone, ReceiptText, Repeat2, ShieldCheck, ShieldOff, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { formatMoney, type ConversationDetail } from "@vyro/core/browser";
import { Avatar } from "@/components/common/avatar";
import { ConfirmDialog } from "@/components/common/confirm";
import { CustomerName } from "@/components/common/customer-name";
import { useErrorMessage } from "@/components/common/states";
import { useShell } from "@/components/shell/context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { formatDate, formatDateTime } from "@/lib/utils";

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <span className="mt-0.5 text-subtle [&_svg]:size-4">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-subtle">{label}</p>
        <div className="mt-0.5 break-words text-[13px]">{children}</div>
      </div>
    </div>
  );
}

export function CustomerPanel({ detail, onDeleted }: { detail: ConversationDetail; onDeleted: () => void }) {
  const t = useTranslations("inbox.customer");
  const locale = useLocale() as "en" | "ar";
  const { user, currency } = useShell();
  const errorMessage = useErrorMessage();
  const { customer, conversation, handovers } = detail;
  const [confirm, setConfirm] = React.useState(false);

  const remove = async () => {
    try {
      await api(`/customers/${customer.id}`, { method: "DELETE" });
      toast.success(t("deleted"));
      onDeleted();
    } catch (err) {
      toast.error(errorMessage(err));
      throw err;
    }
  };

  return (
    <div className="px-5 pb-8 pt-6">
      <div className="flex flex-col items-center text-center">
        <Avatar name={customer.name} seed={conversation.id} className="size-16 text-lg" />
        <p className="mt-3 font-display text-base font-semibold">{customer.name || t("unknownName")}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
          <Badge tone={customer.returning ? "primary" : "neutral"}>
            <Repeat2 />
            {customer.returning ? t("returning") : t("newCustomer")}
          </Badge>
          {customer.tags.map((tag) => (
            <Badge key={tag} tone="outline">
              {tag}
            </Badge>
          ))}
        </div>
      </div>

      <div className="mt-5 divide-y divide-line/70 border-y border-line/70">
        <Row icon={<Phone />} label={t("phone")}>
          <CustomerName name={null} phone={customer.phone} />
        </Row>
        {customer.email ? (
          <Row icon={<Mail />} label={t("email")}>
            <span dir="ltr">{customer.email}</span>
          </Row>
        ) : null}
        <Row icon={<Languages />} label={t("language")}>
          {customer.language === "ar" ? t("langAr") : customer.language === "en" ? t("langEn") : t("langUnknown")}
        </Row>
        <Row icon={<Cake />} label={t("birthday")}>
          {customer.birthday ? formatDate(customer.birthday, locale) : t("notSet")}
        </Row>
        <Row icon={customer.optIn && !customer.optedOutAt ? <ShieldCheck /> : <ShieldOff />} label={t("marketing")}>
          {customer.optedOutAt ? t("optedOut", { date: formatDate(customer.optedOutAt, locale) }) : customer.optIn ? t("optedIn") : t("notOptedIn")}
        </Row>
        <Row icon={<ReceiptText />} label={t("odoo")}>
          {customer.odooPartnerId ? t("odooLinked", { id: customer.odooPartnerId }) : t("odooNotLinked")}
        </Row>
      </div>

      <section className="mt-6">
        <h3 className="text-[13px] font-semibold">{t("orders")}</h3>
        {customer.pastOrders.length === 0 ? (
          <p className="mt-2 text-[13px] text-subtle">{t("noOrders")}</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {customer.pastOrders.map((o) => (
              <li key={`${o.name}-${o.date}`} className="flex items-center justify-between gap-3 rounded-xl bg-canvas px-3 py-2 text-[13px]">
                <span className="min-w-0">
                  <span className="block font-medium rtl:text-right" dir="ltr">
                    {o.name}
                  </span>
                  <span className="block text-xs text-subtle">
                    {formatDate(o.date, locale)} / {t.has(`orderState.${o.state}`) ? t(`orderState.${o.state}`) : o.state}
                  </span>
                </span>
                <span className="tabular shrink-0 font-medium">{formatMoney(o.total, currency, locale)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {conversation.summary ? (
        <section className="mt-6">
          <h3 className="text-[13px] font-semibold">{t("summary")}</h3>
          <p className="mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-subtle" dir="auto">
            {conversation.summary}
          </p>
        </section>
      ) : null}

      {handovers.length > 0 ? (
        <section className="mt-6">
          <h3 className="text-[13px] font-semibold">{t("handovers")}</h3>
          <ul className="mt-2 space-y-2">
            {handovers.map((h) => (
              <li key={h.id} className="rounded-xl border border-line px-3 py-2.5 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={h.resolvedAt ? "good" : "bad"}>{h.resolvedAt ? t("handoverResolved") : t("handoverOpen")}</Badge>
                  <span className="text-[11px] text-subtle">{formatDateTime(h.createdAt, locale)}</span>
                </div>
                <p className="mt-1.5 font-medium" dir="auto">
                  {h.reason}
                </p>
                {h.summary ? (
                  <p className="mt-1 text-xs leading-relaxed text-subtle" dir="auto">
                    {h.summary}
                  </p>
                ) : null}
                {h.resolvedByName ? <p className="mt-1 text-[11px] text-subtle">{t("resolvedBy", { name: h.resolvedByName })}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {user.role === "admin" ? (
        <section className="mt-8 rounded-xl border border-bad/20 bg-bad/[0.03] p-3.5">
          <h3 className="text-[13px] font-semibold">{t("privacyTitle")}</h3>
          <p className="mt-1 text-xs leading-relaxed text-subtle">{t("privacyText")}</p>
          <Button variant="danger-ghost" size="sm" className="mt-2 -ms-2" onClick={() => setConfirm(true)}>
            <Trash2 />
            {t("delete")}
          </Button>
          <ConfirmDialog
            open={confirm}
            onOpenChange={setConfirm}
            title={t("deleteTitle")}
            description={t("deleteText")}
            confirmLabel={t("delete")}
            onConfirm={remove}
          />
        </section>
      ) : null}
    </div>
  );
}
