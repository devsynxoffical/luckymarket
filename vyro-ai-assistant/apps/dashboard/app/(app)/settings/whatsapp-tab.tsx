"use client";

/* eslint-disable @next/next/no-img-element */
import * as React from "react";
import { CheckCircle2, LogOut, QrCode, RefreshCw, Smartphone } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import type { WhatsAppStatus } from "@vyro/core/browser";
import { ConfirmDialog } from "@/components/common/confirm";
import { ErrorState, useErrorMessage } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldHint, Input, Label } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api, useFetch } from "@/lib/api";
import { useSocketEvent } from "@/lib/socket";
import { formatDateTime } from "@/lib/utils";

const TONE: Record<WhatsAppStatus["state"], "good" | "warn" | "bad" | "neutral" | "primary"> = {
  connected: "good",
  connecting: "primary",
  qr: "warn",
  logged_out: "bad",
  error: "bad",
  disabled: "neutral",
};

export function WhatsAppTab() {
  const t = useTranslations("settings.whatsapp");
  const tw = useTranslations("whatsapp");
  const locale = useLocale();
  const errorMessage = useErrorMessage();
  const { data, error, loading, reload, setData } = useFetch<WhatsAppStatus>("/whatsapp/status");
  const [busy, setBusy] = React.useState<"connect" | "logout" | "pair" | null>(null);
  const [confirmLogout, setConfirmLogout] = React.useState(false);
  const [phone, setPhone] = React.useState("");
  const [code, setCode] = React.useState<string | null>(null);

  useSocketEvent("whatsapp:status", (status) => setData(status));

  // Fallback polling while waiting for a scan, in case the live connection is down.
  React.useEffect(() => {
    if (!data || (data.state !== "qr" && data.state !== "connecting")) return;
    const id = setInterval(() => void reload(), 5000);
    return () => clearInterval(id);
  }, [data, reload]);

  React.useEffect(() => {
    if (data?.state === "connected") setCode(null);
  }, [data?.state]);

  const connect = async () => {
    setBusy("connect");
    try {
      setData(await api<WhatsAppStatus>("/whatsapp/connect", { method: "POST" }));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const logout = async () => {
    try {
      setData(await api<WhatsAppStatus>("/whatsapp/logout", { method: "POST" }));
      toast.success(t("loggedOut"));
    } catch (err) {
      toast.error(errorMessage(err));
      throw err;
    }
  };

  const pair = async () => {
    setBusy("pair");
    try {
      const res = await api<{ code: string }>("/whatsapp/pairing-code", { method: "POST", body: { phone: phone.trim() } });
      setCode(res.code);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  if (error && !data) {
    return (
      <Card>
        <ErrorState error={error} onRetry={reload} />
      </Card>
    );
  }
  if (loading || !data) return <Skeleton className="h-[420px] rounded-2xl" />;

  const pairingCode = code ?? data.pairingCode;
  const waiting = data.state === "qr" || data.state === "connecting";

  return (
    <div className="grid items-start gap-6 xl:grid-cols-5">
      <Card className="xl:col-span-3">
        <CardHeader>
          <div>
            <CardTitle>{t("title")}</CardTitle>
            <CardDescription>{t("description")}</CardDescription>
          </div>
          <Badge tone={TONE[data.state]}>{tw(`state.${data.state}`)}</Badge>
        </CardHeader>
        <CardContent>
          {data.state === "disabled" ? (
            <div className="rounded-xl bg-canvas px-4 py-4 text-[13px] leading-relaxed text-subtle">
              <p className="font-medium text-ink">{t("disabled.title")}</p>
              <p className="mt-1">{t("disabled.text")}</p>
            </div>
          ) : data.state === "connected" ? (
            <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-good/10 text-good">
                <CheckCircle2 className="size-8" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-semibold rtl:text-right" dir="ltr">
                  {data.phone ?? "-"}
                </p>
                <p className="text-[13px] text-subtle">{data.name ? t("connectedAs", { name: data.name }) : t("connected")}</p>
                <p className="mt-1 text-xs text-subtle">
                  {data.lastMessageAt ? t("lastMessage", { date: formatDateTime(data.lastMessageAt, locale) }) : t("noMessagesYet")}
                </p>
              </div>
              <Button variant="danger-ghost" onClick={() => setConfirmLogout(true)}>
                <LogOut className="rtl:-scale-x-100" />
                {t("logout")}
              </Button>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-[auto_1fr]">
              <div className="mx-auto flex size-[232px] items-center justify-center rounded-2xl border border-line bg-white p-3 md:mx-0">
                {data.qr ? (
                  <img src={data.qr} alt={t("qrAlt")} className="size-full" />
                ) : (
                  <div className="flex flex-col items-center gap-3 text-center text-subtle">
                    <QrCode className="size-10 opacity-40" />
                    <p className="max-w-[160px] text-xs leading-relaxed">{data.state === "connecting" ? t("preparingQr") : t("noQr")}</p>
                  </div>
                )}
              </div>
              <div className="min-w-0">
                {data.state === "logged_out" || data.state === "error" ? (
                  <p className="mb-4 rounded-xl bg-bad/[0.07] px-3.5 py-3 text-[13px] leading-relaxed text-bad">
                    {data.state === "logged_out" ? t("loggedOutNotice") : t("errorNotice", { error: data.error ?? "" })}
                  </p>
                ) : null}
                <p className="text-sm font-medium">{t("steps.title")}</p>
                <ol className="mt-2 list-decimal space-y-1.5 ps-5 text-[13px] leading-relaxed text-subtle">
                  <li>{t("steps.one")}</li>
                  <li>{t("steps.two")}</li>
                  <li>{t("steps.three")}</li>
                </ol>
                <Button variant="outline" className="mt-4" onClick={connect} loading={busy === "connect"}>
                  {busy === "connect" ? null : <RefreshCw />}
                  {waiting ? t("refreshQr") : t("connect")}
                </Button>

                <div className="mt-6 border-t border-line pt-5">
                  <p className="text-sm font-medium">{t("pairing.title")}</p>
                  <p className="mt-1 text-xs leading-relaxed text-subtle">{t("pairing.text")}</p>
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <div className="min-w-[180px] flex-1">
                      <Label htmlFor="wa-phone" className="text-xs font-normal text-subtle">
                        {t("pairing.phone")}
                      </Label>
                      <Input id="wa-phone" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+968 9XXX XXXX" />
                    </div>
                    <Button variant="subtle" onClick={pair} loading={busy === "pair"} disabled={!phone.trim()}>
                      {t("pairing.get")}
                    </Button>
                  </div>
                  {pairingCode ? (
                    <div className="mt-4 rounded-xl bg-primary/[0.06] px-4 py-3" role="status">
                      <p className="text-xs text-subtle">{t("pairing.codeLabel")}</p>
                      <p className="mt-1 font-mono text-2xl font-semibold tracking-[0.3em] text-primary rtl:text-right" dir="ltr">
                        {pairingCode}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="xl:col-span-2">
        <CardHeader>
          <div>
            <CardTitle>{t("safety.title")}</CardTitle>
            <CardDescription>{t("safety.description")}</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/[0.08] text-primary">
              <Smartphone className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="tabular text-sm font-medium">{t("safety.sent", { sent: data.sentToday, limit: data.dailyLimit })}</p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/[0.06]">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${data.dailyLimit > 0 ? Math.min(100, (data.sentToday / data.dailyLimit) * 100) : 0}%` }}
                />
              </div>
            </div>
          </div>
          <ul className="mt-5 list-disc space-y-1.5 ps-5 text-[13px] leading-relaxed text-subtle">
            <li>{t("safety.rule1")}</li>
            <li>{t("safety.rule2")}</li>
            <li>{t("safety.rule3")}</li>
          </ul>
          <FieldHint className="mt-4">{t("safety.note")}</FieldHint>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmLogout}
        onOpenChange={setConfirmLogout}
        title={t("logoutTitle")}
        description={t("logoutText")}
        confirmLabel={t("logout")}
        onConfirm={logout}
      />
    </div>
  );
}
