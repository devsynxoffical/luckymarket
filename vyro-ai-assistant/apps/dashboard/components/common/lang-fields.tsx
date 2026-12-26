"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Input, Label, Textarea } from "@/components/ui/input";

/** English and Arabic versions of one text, side by side on wide screens. */
export function LangPair({
  label,
  valueEn,
  valueAr,
  onChangeEn,
  onChangeAr,
  multiline = true,
  rows = 3,
  idPrefix,
  hint,
}: {
  label: string;
  valueEn: string;
  valueAr: string;
  onChangeEn: (value: string) => void;
  onChangeAr: (value: string) => void;
  multiline?: boolean;
  rows?: number;
  idPrefix: string;
  hint?: React.ReactNode;
}) {
  const t = useTranslations("common");
  const Field = multiline ? Textarea : Input;
  return (
    <div>
      <p className="mb-2 text-[13px] font-medium">{label}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <Label htmlFor={`${idPrefix}-en`} className="text-xs font-normal text-subtle">
            {t("english")}
          </Label>
          <Field id={`${idPrefix}-en`} dir="ltr" lang="en" rows={rows} value={valueEn} onChange={(e) => onChangeEn(e.target.value)} />
        </div>
        <div>
          <Label htmlFor={`${idPrefix}-ar`} className="text-xs font-normal text-subtle">
            {t("arabic")}
          </Label>
          <Field
            id={`${idPrefix}-ar`}
            dir="rtl"
            lang="ar"
            rows={rows}
            value={valueAr}
            onChange={(e) => onChangeAr(e.target.value)}
            className="font-[family-name:'IBM_Plex_Sans_Arabic',var(--font-body)]"
          />
        </div>
      </div>
      {hint ? <div className="mt-1.5 text-xs leading-relaxed text-subtle">{hint}</div> : null}
    </div>
  );
}
