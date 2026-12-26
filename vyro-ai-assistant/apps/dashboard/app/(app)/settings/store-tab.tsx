"use client";

/* eslint-disable @next/next/no-img-element */
import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { AppSettings, Lang, StoreFacts } from "@vyro/core/browser";
import { LangPair } from "@/components/common/lang-fields";
import { ErrorState, ListSkeleton, useErrorMessage } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldHint, Input, Label } from "@/components/ui/input";
import { api, useFetch } from "@/lib/api";

const FACTS: { key: string; en: keyof StoreFacts; ar: keyof StoreFacts; multiline: boolean }[] = [
  { key: "about", en: "about", ar: "aboutAr", multiline: true },
  { key: "workingHours", en: "workingHours", ar: "workingHoursAr", multiline: false },
  { key: "deliveryPolicy", en: "deliveryPolicy", ar: "deliveryPolicyAr", multiline: true },
  { key: "returnPolicy", en: "returnPolicy", ar: "returnPolicyAr", multiline: true },
  { key: "paymentMethods", en: "paymentMethods", ar: "paymentMethodsAr", multiline: true },
];

const HEX = /^#[0-9a-f]{6}$/i;

export function StoreTab() {
  const t = useTranslations("settings.store");
  const tc = useTranslations("common");
  const router = useRouter();
  const errorMessage = useErrorMessage();
  const { data, error, loading, reload, setData } = useFetch<AppSettings>("/settings");
  const [form, setForm] = React.useState<AppSettings | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  if (error && !data) {
    return (
      <Card>
        <ErrorState error={error} onRetry={reload} />
      </Card>
    );
  }
  if (loading || !form || !data) return <ListSkeleton rows={5} />;

  const dirty = JSON.stringify(form) !== JSON.stringify(data);
  const colorValid = HEX.test(form.branding.primaryColor);
  const valid = form.branding.storeName.trim() !== "" && colorValid && form.languages.length > 0;

  const save = async () => {
    setSaving(true);
    try {
      const saved = await api<AppSettings>("/settings", {
        method: "PUT",
        body: {
          branding: { ...form.branding, storeName: form.branding.storeName.trim(), logoUrl: form.branding.logoUrl?.trim() || null },
          storeFacts: form.storeFacts,
          staffAlertNumber: form.staffAlertNumber.trim(),
          languages: form.languages,
        },
      });
      setData(saved);
      setForm(saved);
      toast.success(t("saved"));
      // The shell reads the brand from the server: refresh so name, logo and colour update everywhere.
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const setFact = (key: keyof StoreFacts, value: string) => setForm({ ...form, storeFacts: { ...form.storeFacts, [key]: value } });
  const toggleLang = (lang: Lang) =>
    setForm({ ...form, languages: form.languages.includes(lang) ? form.languages.filter((l) => l !== lang) : [...form.languages, lang] });

  return (
    <div className="space-y-6 pb-24">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t("brand.title")}</CardTitle>
            <CardDescription>{t("brand.description")}</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-5 md:grid-cols-2">
          <div>
            <Label htmlFor="st-name">{t("brand.storeName")}</Label>
            <Input id="st-name" dir="auto" value={form.branding.storeName} onChange={(e) => setForm({ ...form, branding: { ...form.branding, storeName: e.target.value } })} />
          </div>
          <div>
            <Label htmlFor="st-color">{t("brand.color")}</Label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label={t("brand.color")}
                value={colorValid ? form.branding.primaryColor : "#7B3FF2"}
                onChange={(e) => setForm({ ...form, branding: { ...form.branding, primaryColor: e.target.value.toUpperCase() } })}
                className="size-10 shrink-0 cursor-pointer rounded-xl border border-line bg-surface p-1"
              />
              <Input
                id="st-color"
                dir="ltr"
                value={form.branding.primaryColor}
                onChange={(e) => setForm({ ...form, branding: { ...form.branding, primaryColor: e.target.value } })}
                aria-invalid={!colorValid}
                className="font-mono"
              />
              <Button variant="ghost" size="sm" onClick={() => setForm({ ...form, branding: { ...form.branding, primaryColor: "#7B3FF2" } })}>
                {t("brand.reset")}
              </Button>
            </div>
            {!colorValid ? <p className="mt-1.5 text-xs text-bad">{t("brand.colorError")}</p> : <FieldHint>{t("brand.colorHint")}</FieldHint>}
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="st-logo">{t("brand.logo")}</Label>
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-canvas">
                {form.branding.logoUrl ? <img src={form.branding.logoUrl} alt="" className="size-full object-contain" /> : null}
              </span>
              <Input
                id="st-logo"
                dir="ltr"
                type="url"
                value={form.branding.logoUrl ?? ""}
                onChange={(e) => setForm({ ...form, branding: { ...form.branding, logoUrl: e.target.value } })}
                placeholder="https://"
              />
            </div>
            <FieldHint>{t("brand.logoHint")}</FieldHint>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t("facts.title")}</CardTitle>
            <CardDescription>{t("facts.description")}</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {FACTS.map((f) => (
            <LangPair
              key={f.key}
              idPrefix={`fact-${f.key}`}
              label={t(`facts.${f.key}`)}
              valueEn={form.storeFacts[f.en]}
              valueAr={form.storeFacts[f.ar]}
              onChangeEn={(v) => setFact(f.en, v)}
              onChangeAr={(v) => setFact(f.ar, v)}
              multiline={f.multiline}
              rows={3}
            />
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t("alerts.title")}</CardTitle>
              <CardDescription>{t("alerts.description")}</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <Label htmlFor="st-alert">{t("alerts.number")}</Label>
              <Input
                id="st-alert"
                dir="ltr"
                inputMode="tel"
                value={form.staffAlertNumber}
                onChange={(e) => setForm({ ...form, staffAlertNumber: e.target.value })}
                placeholder="+968 9XXX XXXX"
              />
              <FieldHint>{t("alerts.numberHint")}</FieldHint>
            </div>
            <fieldset>
              <legend className="mb-2 text-[13px] font-medium">{t("languages.title")}</legend>
              <div className="flex flex-wrap gap-2">
                {(["en", "ar"] as Lang[]).map((lang) => {
                  const on = form.languages.includes(lang);
                  return (
                    <button
                      key={lang}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => toggleLang(lang)}
                      className={
                        on
                          ? "inline-flex items-center gap-1.5 rounded-xl border border-primary bg-primary/[0.08] px-4 py-2 text-sm font-medium text-primary"
                          : "inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2 text-sm text-subtle hover:border-primary/40"
                      }
                    >
                      {on ? <Check className="size-4" /> : null}
                      {lang === "en" ? tc("english") : tc("arabic")}
                    </button>
                  );
                })}
              </div>
              {form.languages.length === 0 ? <p className="mt-1.5 text-xs text-bad">{t("languages.error")}</p> : <FieldHint>{t("languages.hint")}</FieldHint>}
            </fieldset>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t("system.title")}</CardTitle>
              <CardDescription>{t("system.description")}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <dl className="divide-y divide-line/70 text-[13px]">
              <InfoRow label={t("system.currency")} value={data.currency} />
              <InfoRow label={t("system.timezone")} value={data.timezone} />
              <InfoRow label={t("system.aiProvider")} value={data.aiProvider} />
              <InfoRow label={t("system.aiModel")} value={data.aiModel} />
              <InfoRow label={t("system.voiceNotes")} value={<Badge tone={data.voiceNotes ? "good" : "neutral"}>{data.voiceNotes ? t("system.on") : t("system.off")}</Badge>} />
              <InfoRow
                label={t("system.odoo")}
                value={
                  <a href={data.odooUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline" dir="ltr">
                    {data.odooUrl.replace(/^https?:\/\//, "")}
                    <ExternalLink className="size-3" />
                  </a>
                }
              />
              <InfoRow
                label={t("system.webchat")}
                value={
                  <a href={data.webchatUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline" dir="ltr">
                    {data.webchatUrl.replace(/^https?:\/\//, "")}
                    <ExternalLink className="size-3" />
                  </a>
                }
              />
            </dl>
          </CardContent>
        </Card>
      </div>

      {/* Sticky save bar */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 lg:ps-64">
        <div className="pointer-events-auto mx-auto flex max-w-[1280px] items-center justify-end gap-3 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-10">
          <p className="me-auto text-xs text-subtle">{dirty ? t("unsaved") : t("allSaved")}</p>
          <Button variant="outline" disabled={!dirty || saving} onClick={() => setForm(data)}>
            {t("discard")}
          </Button>
          <Button onClick={save} loading={saving} disabled={!dirty || !valid}>
            {tc("saveChanges")}
          </Button>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className="text-subtle">{label}</dt>
      <dd className="min-w-0 truncate text-end font-medium">{value}</dd>
    </div>
  );
}
