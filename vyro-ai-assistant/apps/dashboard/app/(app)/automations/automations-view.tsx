"use client";

import * as React from "react";
import { Cake, Eye, History, Play, ShoppingCart, Zap } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import type { AutomationConfig, AutomationJob, AutomationRun, AutomationRunResult } from "@vyro/core/browser";
import { LangPair } from "@/components/common/lang-fields";
import { PageContainer, PageHeader, SectionTitle } from "@/components/common/page";
import { Segmented } from "@/components/common/segmented";
import { EmptyState, ErrorState, useErrorMessage } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FieldHint, Input, Label } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableWrap, Td, Th, Tr } from "@/components/ui/table";
import { api, useFetch } from "@/lib/api";
import { cn, formatDateTime } from "@/lib/utils";

interface AutomationsResponse {
  configs: AutomationConfig[];
  runs: AutomationRun[];
  testCustomer: { name: string; phone: string } | null;
}

const VARIABLES: Record<AutomationJob, string[]> = {
  birthday: ["{name}", "{code}", "{store}"],
  abandoned_cart: ["{name}", "{products}", "{cart_link}", "{store}"],
};

const STATUS_TONE: Record<AutomationRun["status"], "good" | "primary" | "neutral" | "bad"> = {
  sent: "good",
  dry_run: "primary",
  skipped: "neutral",
  failed: "bad",
};

function AutomationCard({
  initial,
  testCustomer,
  onSaved,
  onRan,
}: {
  initial: AutomationConfig;
  testCustomer: AutomationsResponse["testCustomer"];
  onSaved: (config: AutomationConfig) => void;
  onRan: () => void;
}) {
  const t = useTranslations("automations");
  const tc = useTranslations("common");
  const errorMessage = useErrorMessage();
  const job = initial.job;
  const [config, setConfig] = React.useState(initial);
  const [saving, setSaving] = React.useState(false);
  const [running, setRunning] = React.useState<"send" | "dry" | null>(null);
  const [result, setResult] = React.useState<AutomationRunResult | null>(null);
  const [phone, setPhone] = React.useState("");

  const dirty = JSON.stringify(config) !== JSON.stringify(initial);
  const Icon = job === "birthday" ? Cake : ShoppingCart;

  const put = async (patch: Partial<AutomationConfig>) => {
    const saved = await api<AutomationConfig>(`/automations/${job}`, { method: "PUT", body: patch });
    setConfig(saved);
    onSaved(saved);
    return saved;
  };

  const save = async () => {
    setSaving(true);
    try {
      await put(config);
      toast.success(t("toasts.saved"));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (enabled: boolean) => {
    const before = config;
    setConfig({ ...config, enabled });
    try {
      await api<AutomationConfig>(`/automations/${job}`, { method: "PUT", body: { enabled } }).then((saved) => onSaved({ ...saved }));
      toast.success(enabled ? t("toasts.on") : t("toasts.off"));
    } catch (err) {
      setConfig(before);
      toast.error(errorMessage(err));
    }
  };

  const run = async (dryRun: boolean) => {
    setRunning(dryRun ? "dry" : "send");
    setResult(null);
    try {
      const res = await api<AutomationRunResult>(`/automations/${job}/run-test`, {
        method: "POST",
        body: { dryRun, phone: phone.trim() || undefined },
      });
      setResult(res);
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
      onRan();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRunning(null);
    }
  };

  const num = (v: string) => (v === "" ? 0 : Math.max(0, Number(v)));

  return (
    <Card className="flex flex-col" data-testid={`automation-${config.job}`}>
      <div className="flex items-start gap-4 px-5 pt-5 sm:px-6">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[17px] font-semibold leading-tight">{t(`${job}.title`)}</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-subtle">{t(`${job}.description`)}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Switch checked={config.enabled} onCheckedChange={toggle} aria-label={t("enabled")} />
          <span className={cn("text-[11px]", config.enabled ? "text-good" : "text-subtle")}>{config.enabled ? t("on") : t("off")}</span>
        </div>
      </div>

      <div className="space-y-5 px-5 pb-5 pt-5 sm:px-6">
        <LangPair
          idPrefix={`${job}-tpl`}
          label={t("template")}
          valueEn={config.templateEn}
          valueAr={config.templateAr}
          onChangeEn={(v) => setConfig({ ...config, templateEn: v })}
          onChangeAr={(v) => setConfig({ ...config, templateAr: v })}
          rows={5}
          hint={
            <span className="flex flex-wrap items-center gap-1.5">
              {t("variables")}
              {VARIABLES[job].map((v) => (
                <code key={v} dir="ltr" className="rounded-md bg-primary/[0.08] px-1.5 py-0.5 font-mono text-[11px] text-primary">
                  {v}
                </code>
              ))}
            </span>
          }
        />

        <div className="grid gap-4 sm:grid-cols-3">
          {job === "birthday" ? (
            <div>
              <Label htmlFor={`${job}-time`}>{t("birthday.sendTime")}</Label>
              <Input id={`${job}-time`} type="time" dir="ltr" value={config.sendTime} onChange={(e) => setConfig({ ...config, sendTime: e.target.value })} />
            </div>
          ) : (
            <>
              <div>
                <Label htmlFor={`${job}-delay`}>{t("abandoned_cart.delay")}</Label>
                <Input
                  id={`${job}-delay`}
                  type="number"
                  min="0"
                  step="0.5"
                  dir="ltr"
                  value={config.delayHours}
                  onChange={(e) => setConfig({ ...config, delayHours: num(e.target.value) })}
                />
              </div>
              <div>
                <Label htmlFor={`${job}-max`}>{t("abandoned_cart.maxAge")}</Label>
                <Input
                  id={`${job}-max`}
                  type="number"
                  min="1"
                  step="1"
                  dir="ltr"
                  value={config.maxAgeHours}
                  onChange={(e) => setConfig({ ...config, maxAgeHours: num(e.target.value) })}
                />
              </div>
            </>
          )}
          <div>
            <Label htmlFor={`${job}-limit`}>{t("dailyLimit")}</Label>
            <Input
              id={`${job}-limit`}
              type="number"
              min="0"
              step="1"
              dir="ltr"
              value={config.dailyLimit}
              onChange={(e) => setConfig({ ...config, dailyLimit: num(e.target.value) })}
            />
          </div>
        </div>
        <FieldHint className="-mt-2">{t(`${job}.timingHint`)}</FieldHint>

        <div className="flex justify-end">
          <Button variant={dirty ? "solid" : "outline"} onClick={save} loading={saving} disabled={!dirty}>
            {tc("saveChanges")}
          </Button>
        </div>
      </div>

      {/* Demo trigger */}
      <div className="mt-auto rounded-b-2xl border-t border-line bg-canvas/70 px-5 py-5 sm:px-6">
        <h3 className="font-sans text-sm font-semibold tracking-normal">{t("test.title")}</h3>
        <p className="mt-1 text-xs leading-relaxed text-subtle">
          {testCustomer ? t("test.withCustomer", { name: testCustomer.name, phone: testCustomer.phone }) : t("test.noCustomer")}
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-[180px] flex-1">
            <Label htmlFor={`${job}-phone`} className="text-xs font-normal text-subtle">
              {t("test.phone")}
            </Label>
            <Input id={`${job}-phone`} dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={testCustomer?.phone ?? "+968 9XXX XXXX"} />
          </div>
          <Button variant="outline" onClick={() => run(true)} loading={running === "dry"} disabled={running !== null}>
            {running === "dry" ? null : <Eye />}
            {t("test.preview")}
          </Button>
          <Button onClick={() => run(false)} loading={running === "send"} disabled={running !== null || dirty}>
            {running === "send" ? null : <Play className="rtl:-scale-x-100" />}
            {t("test.run")}
          </Button>
        </div>
        {dirty ? <p className="mt-2 text-xs text-warn">{t("test.saveFirst")}</p> : null}
        {result ? (
          <div className="mt-4 animate-slide-up" role="status" data-testid="automation-result">
            <p className="flex flex-wrap items-center gap-2 text-[13px]">
              <Badge tone={STATUS_TONE[result.status]}>{t(`status.${result.status}`)}</Badge>
              <span dir="auto">{result.message}</span>
            </p>
            {result.chatUrl ? (
              <a href={result.chatUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-primary underline-offset-4 hover:underline" data-testid="automation-chat-link">
                {t("test.openChat")}
              </a>
            ) : null}
            {result.preview ? (
              <div className="chat-wallpaper mt-3 rounded-xl p-3">
                <p className="ms-auto w-fit max-w-[92%] whitespace-pre-wrap break-words rounded-2xl rounded-se-md bg-[#EDE6FF] px-3.5 py-2 text-sm leading-relaxed shadow-sm" dir="auto">
                  {result.preview}
                </p>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </Card>
  );
}

export function AutomationsView() {
  const t = useTranslations("automations");
  const locale = useLocale();
  const { data, error, loading, reload, setData } = useFetch<AutomationsResponse>("/automations");
  const [jobFilter, setJobFilter] = React.useState<"all" | AutomationJob>("all");

  const order: AutomationJob[] = ["birthday", "abandoned_cart"];
  const configs = order.map((j) => data?.configs.find((c) => c.job === j)).filter((c): c is AutomationConfig => !!c);
  const runs = (data?.runs ?? []).filter((r) => jobFilter === "all" || r.job === jobFilter);

  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />

      {error && !data ? (
        <Card>
          <ErrorState error={error} onRetry={reload} />
        </Card>
      ) : loading && !data ? (
        <div className="grid gap-6 xl:grid-cols-2" aria-busy="true">
          <Skeleton className="h-[640px] rounded-2xl" />
          <Skeleton className="h-[640px] rounded-2xl" />
        </div>
      ) : configs.length === 0 ? (
        <Card>
          <EmptyState icon={<Zap />} title={t("emptyConfigs")} />
        </Card>
      ) : (
        <>
          <div className="grid items-stretch gap-6 xl:grid-cols-2">
            {configs.map((c) => (
              <AutomationCard
                key={c.job}
                initial={c}
                testCustomer={data?.testCustomer ?? null}
                onSaved={(saved) => setData((d) => (d ? { ...d, configs: d.configs.map((x) => (x.job === saved.job ? saved : x)) } : d))}
                onRan={() => void reload()}
              />
            ))}
          </div>

          <section className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <SectionTitle title={t("history.title")} description={t("history.description")} />
              <Segmented<"all" | AutomationJob>
                className="mb-4"
                value={jobFilter}
                onChange={setJobFilter}
                label={t("history.filter")}
                options={[
                  { value: "all", label: t("history.all") },
                  { value: "birthday", label: t("birthday.short") },
                  { value: "abandoned_cart", label: t("abandoned_cart.short") },
                ]}
              />
            </div>
            <Card className="overflow-hidden">
              {runs.length === 0 ? (
                <EmptyState icon={<History />} title={t("history.emptyTitle")} description={t("history.emptyText")} />
              ) : (
                <TableWrap>
                  <Table className="min-w-[760px]">
                    <thead>
                      <tr>
                        <Th>{t("history.cols.when")}</Th>
                        <Th>{t("history.cols.automation")}</Th>
                        <Th>{t("history.cols.customer")}</Th>
                        <Th>{t("history.cols.status")}</Th>
                        <Th>{t("history.cols.message")}</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {runs.map((r) => (
                        <Tr key={r.id}>
                          <Td className="whitespace-nowrap text-xs text-subtle">{formatDateTime(r.sentAt, locale)}</Td>
                          <Td className="whitespace-nowrap">{t(`${r.job}.short`)}</Td>
                          <Td>
                            <span className="block">{r.customerName ?? (r.customerPhone ? <span dir="ltr">{r.customerPhone}</span> : "-")}</span>
                            {r.customerName && r.customerPhone ? (
                              <span className="block text-xs text-subtle rtl:text-right" dir="ltr">
                                {r.customerPhone}
                              </span>
                            ) : null}
                          </Td>
                          <Td>
                            <Badge tone={STATUS_TONE[r.status]}>{t(`status.${r.status}`)}</Badge>
                            {r.detail ? (
                              <span className="mt-1 block max-w-[220px] text-xs text-subtle" dir="auto">
                                {r.detail}
                              </span>
                            ) : null}
                          </Td>
                          <Td className="max-w-[340px]">
                            <span className="line-clamp-2 text-xs text-subtle" title={r.preview ?? undefined}>
                              <span dir="auto">{r.preview ?? "-"}</span>
                            </span>
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              )}
            </Card>
          </section>
        </>
      )}
    </PageContainer>
  );
}
