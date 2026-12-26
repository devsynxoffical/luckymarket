"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { login, setLocale } from "@/lib/actions";

export function LoginForm() {
  const t = useTranslations("login");
  const locale = useLocale();
  const router = useRouter();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [, startTransition] = React.useTransition();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const result = await login(email, password);
    if (result.ok) {
      router.replace("/");
      router.refresh();
      return;
    }
    setError(t(`errors.${result.error}`));
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
      <div>
        <Label htmlFor="email">{t("email")}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          dir="ltr"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@store.com"
          className="h-11"
        />
      </div>
      <div>
        <Label htmlFor="password">{t("password")}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          dir="ltr"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-11"
        />
      </div>
      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-bad/[0.08] px-3.5 py-3 text-[13px] leading-relaxed text-bad">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!email || !password}>
        {t("submit")}
      </Button>
      <div className="flex items-center justify-between pt-2 text-xs text-subtle">
        <span>{t("sessionNote")}</span>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
          onClick={() =>
            startTransition(async () => {
              await setLocale(locale === "ar" ? "en" : "ar");
              router.refresh();
            })
          }
        >
          <Languages className="size-3.5" />
          <span lang={locale === "ar" ? "en" : "ar"}>{locale === "ar" ? "English" : "العربية"}</span>
        </button>
      </div>
    </form>
  );
}
