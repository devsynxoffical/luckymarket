"use client";

import * as React from "react";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { formatMoney, type DeliveryZone } from "@vyro/core/browser";
import { ConfirmDialog } from "@/components/common/confirm";
import { PageContainer, PageHeader } from "@/components/common/page";
import { EmptyState, ErrorState, ListSkeleton, useErrorMessage } from "@/components/common/states";
import { useShell } from "@/components/shell/context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldHint, Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableWrap, Td, Th, Tr } from "@/components/ui/table";
import { Tooltip } from "@/components/ui/tooltip";
import { api, useFetch } from "@/lib/api";

interface Draft {
  id: string | null;
  nameEn: string;
  nameAr: string;
  fee: string;
  sameDayCutoff: string;
  supported: boolean;
  aliases: string;
}

const emptyDraft: Draft = { id: null, nameEn: "", nameAr: "", fee: "", sameDayCutoff: "14:00", supported: true, aliases: "" };

export function ZonesView() {
  const t = useTranslations("zones");
  const tc = useTranslations("common");
  const locale = useLocale() as "en" | "ar";
  const { currency } = useShell();
  const errorMessage = useErrorMessage();
  const { data, error, loading, reload, setData } = useFetch<DeliveryZone[]>("/delivery-zones");
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState<DeliveryZone | null>(null);

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    const body = {
      nameEn: draft.nameEn.trim(),
      nameAr: draft.nameAr.trim(),
      fee: draft.supported ? Number(draft.fee) || 0 : 0,
      sameDayCutoff: draft.sameDayCutoff || "00:00",
      supported: draft.supported,
      aliases: draft.aliases
        .split(/[,،\n]/)
        .map((a) => a.trim())
        .filter(Boolean),
    };
    try {
      if (draft.id) {
        const updated = await api<DeliveryZone>(`/delivery-zones/${draft.id}`, { method: "PATCH", body });
        setData((list) => list?.map((z) => (z.id === updated.id ? updated : z)));
        toast.success(t("toasts.updated"));
      } else {
        const created = await api<DeliveryZone>("/delivery-zones", { method: "POST", body });
        setData((list) => [...(list ?? []), created]);
        toast.success(t("toasts.created"));
      }
      setDraft(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (zone: DeliveryZone, supported: boolean) => {
    setData((list) => list?.map((z) => (z.id === zone.id ? { ...z, supported } : z)));
    try {
      const updated = await api<DeliveryZone>(`/delivery-zones/${zone.id}`, { method: "PATCH", body: { supported } });
      setData((list) => list?.map((z) => (z.id === updated.id ? updated : z)));
      toast.success(supported ? t("toasts.supported") : t("toasts.restricted"));
    } catch (err) {
      setData((list) => list?.map((z) => (z.id === zone.id ? zone : z)));
      toast.error(errorMessage(err));
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await api(`/delivery-zones/${deleting.id}`, { method: "DELETE" });
      setData((list) => list?.filter((z) => z.id !== deleting.id));
      toast.success(t("toasts.deleted"));
    } catch (err) {
      toast.error(errorMessage(err));
      throw err;
    }
  };

  const edit = (z: DeliveryZone) =>
    setDraft({
      id: z.id,
      nameEn: z.nameEn,
      nameAr: z.nameAr,
      fee: String(z.fee),
      sameDayCutoff: z.sameDayCutoff,
      supported: z.supported,
      aliases: z.aliases.join(", "),
    });

  const supportedCount = (data ?? []).filter((z) => z.supported).length;

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button onClick={() => setDraft({ ...emptyDraft })}>
            <Plus />
            {t("add")}
          </Button>
        }
      />

      {error && !data ? (
        <Card>
          <ErrorState error={error} onRetry={reload} />
        </Card>
      ) : loading && !data ? (
        <ListSkeleton rows={6} />
      ) : !data || data.length === 0 ? (
        <Card>
          <EmptyState icon={<MapPin />} title={t("empty.title")} description={t("empty.text")} />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3 text-[13px] sm:px-6">
            <Badge tone="good">{t("summary.supported", { count: supportedCount })}</Badge>
            <Badge tone="neutral">{t("summary.restricted", { count: data.length - supportedCount })}</Badge>
          </div>
          <TableWrap>
            <Table className="min-w-[720px]">
              <thead>
                <tr>
                  <Th>{t("cols.area")}</Th>
                  <Th>{t("cols.fee")}</Th>
                  <Th>{t("cols.cutoff")}</Th>
                  <Th>{t("cols.aliases")}</Th>
                  <Th>{t("cols.flowers")}</Th>
                  <Th className="text-end">{tc("actions")}</Th>
                </tr>
              </thead>
              <tbody>
                {data.map((z) => (
                  <Tr key={z.id}>
                    <Td>
                      <span className="block font-medium">{locale === "ar" ? z.nameAr : z.nameEn}</span>
                      <span className="block text-xs text-subtle">
                        <span dir={locale === "ar" ? "ltr" : "rtl"} lang={locale === "ar" ? "en" : "ar"}>
                          {locale === "ar" ? z.nameEn : z.nameAr}
                        </span>
                      </span>
                    </Td>
                    <Td className="tabular whitespace-nowrap">{z.supported ? formatMoney(z.fee, currency, locale) : "-"}</Td>
                    <Td className="tabular rtl:text-right" dir="ltr">
                      {z.supported ? z.sameDayCutoff : "-"}
                    </Td>
                    <Td className="max-w-[240px]">
                      <span className="line-clamp-2 text-xs text-subtle" dir="auto">
                        {z.aliases.length > 0 ? z.aliases.join(", ") : "-"}
                      </span>
                    </Td>
                    <Td>
                      <span className="flex items-center gap-2.5">
                        <Switch checked={z.supported} onCheckedChange={(v) => toggle(z, v)} aria-label={t("cols.flowers")} />
                        <span className="text-xs text-subtle">{z.supported ? t("supported") : t("restricted")}</span>
                      </span>
                    </Td>
                    <Td className="text-end">
                      <span className="inline-flex">
                        <Tooltip label={tc("edit")}>
                          <Button variant="ghost" size="icon-sm" aria-label={tc("edit")} onClick={() => edit(z)}>
                            <Pencil />
                          </Button>
                        </Tooltip>
                        <Tooltip label={tc("delete")}>
                          <Button variant="danger-ghost" size="icon-sm" aria-label={tc("delete")} onClick={() => setDeleting(z)}>
                            <Trash2 />
                          </Button>
                        </Tooltip>
                      </span>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Card>
      )}

      <p className="mt-4 text-xs leading-relaxed text-subtle">{t("footnote")}</p>

      <Dialog open={draft !== null} onOpenChange={(open) => (!open ? setDraft(null) : undefined)}>
        <DialogContent size="md" closeLabel={tc("close")}>
          <DialogHeader>
            <DialogTitle>{draft?.id ? t("form.editTitle") : t("form.newTitle")}</DialogTitle>
            <DialogDescription>{t("form.description")}</DialogDescription>
          </DialogHeader>
          {draft ? (
            <DialogBody className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="zone-en">{t("form.nameEn")}</Label>
                  <Input id="zone-en" dir="ltr" value={draft.nameEn} onChange={(e) => setDraft({ ...draft, nameEn: e.target.value })} autoFocus />
                </div>
                <div>
                  <Label htmlFor="zone-ar">{t("form.nameAr")}</Label>
                  <Input id="zone-ar" dir="rtl" lang="ar" value={draft.nameAr} onChange={(e) => setDraft({ ...draft, nameAr: e.target.value })} />
                </div>
              </div>
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line px-4 py-3">
                <span>
                  <span className="block text-sm font-medium">{t("form.supported")}</span>
                  <span className="block text-xs text-subtle">{t("form.supportedHint")}</span>
                </span>
                <Switch checked={draft.supported} onCheckedChange={(v) => setDraft({ ...draft, supported: v })} />
              </label>
              {draft.supported ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="zone-fee">{t("form.fee", { currency })}</Label>
                    <Input
                      id="zone-fee"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.1"
                      dir="ltr"
                      value={draft.fee}
                      onChange={(e) => setDraft({ ...draft, fee: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="zone-cutoff">{t("form.cutoff")}</Label>
                    <Input id="zone-cutoff" type="time" dir="ltr" value={draft.sameDayCutoff} onChange={(e) => setDraft({ ...draft, sameDayCutoff: e.target.value })} />
                  </div>
                </div>
              ) : null}
              <div>
                <Label htmlFor="zone-aliases">{t("form.aliases")}</Label>
                <Input id="zone-aliases" dir="auto" value={draft.aliases} onChange={(e) => setDraft({ ...draft, aliases: e.target.value })} placeholder={t("form.aliasesPlaceholder")} />
                <FieldHint>{t("form.aliasesHint")}</FieldHint>
              </div>
            </DialogBody>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)} disabled={saving}>
              {tc("cancel")}
            </Button>
            <Button onClick={save} loading={saving} disabled={!draft?.nameEn.trim() || !draft?.nameAr.trim()}>
              {draft?.id ? tc("saveChanges") : t("form.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => (!open ? setDeleting(null) : undefined)}
        title={t("deleteTitle", { name: deleting ? (locale === "ar" ? deleting.nameAr : deleting.nameEn) : "" })}
        description={t("deleteText")}
        confirmLabel={tc("delete")}
        onConfirm={remove}
      />
    </PageContainer>
  );
}
