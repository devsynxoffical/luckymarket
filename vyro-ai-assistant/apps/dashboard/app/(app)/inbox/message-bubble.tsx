"use client";

/* eslint-disable @next/next/no-img-element */
import * as React from "react";
import { Bot, Check, ChevronDown, CircleAlert, MapPin, Mic, PencilLine, Wrench } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatMoney, type MessageView, type ToolCallView } from "@vyro/core/browser";
import { useShell } from "@/components/shell/context";
import { cn, formatDuration, formatTime } from "@/lib/utils";

function pretty(value: unknown): string {
  let text: string;
  try {
    text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
  } catch {
    text = String(value);
  }
  if (text === undefined) return "";
  return text.length > 2400 ? `${text.slice(0, 2400)}\n...` : text;
}

function ToolStep({ call }: { call: ToolCallView }) {
  const t = useTranslations("inbox.steps");
  const locale = useLocale();
  const [open, setOpen] = React.useState(false);
  return (
    <li className="rounded-lg border border-line bg-surface">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center gap-2 px-2.5 py-1.5 text-start text-xs">
        {call.ok ? <Check className="size-3.5 shrink-0 text-good" /> : <CircleAlert className="size-3.5 shrink-0 text-bad" />}
        <code dir="ltr" className="min-w-0 flex-1 truncate font-mono text-[12px] text-ink">
          {call.tool}
        </code>
        <span className="tabular shrink-0 text-subtle">{formatDuration(call.ms, locale)}</span>
        <ChevronDown className={cn("size-3.5 shrink-0 text-subtle transition-transform", open && "rotate-180")} />
      </button>
      {open ? (
        <div dir="ltr" className="space-y-2 border-t border-line px-2.5 py-2 text-start">
          <div>
            <p className="mb-1 text-[11px] text-subtle">{t("input")}</p>
            <pre className="scroll-thin max-h-40 overflow-auto rounded-md bg-canvas p-2 font-mono text-[11px] leading-relaxed text-ink">{pretty(call.input)}</pre>
          </div>
          <div>
            <p className="mb-1 text-[11px] text-subtle">{call.ok ? t("output") : t("error")}</p>
            <pre className="scroll-thin max-h-48 overflow-auto rounded-md bg-canvas p-2 font-mono text-[11px] leading-relaxed text-ink">{pretty(call.output)}</pre>
          </div>
        </div>
      ) : null}
    </li>
  );
}

export function MessageBubble({ message, onCorrect }: { message: MessageView; onCorrect: () => void }) {
  const t = useTranslations("inbox");
  const locale = useLocale() as "en" | "ar";
  const { currency } = useShell();
  const [stepsOpen, setStepsOpen] = React.useState(false);

  if (message.sender === "system" || message.type === "system") {
    return (
      <p className="mx-auto my-1 w-fit max-w-[90%] rounded-full bg-surface/90 px-3 py-1 text-center text-[11px] text-subtle shadow-sm" dir="auto">
        {message.text}
      </p>
    );
  }

  const outgoing = message.direction === "out";
  const isBot = message.sender === "bot";
  const isStaff = message.sender === "staff";
  const steps = message.toolCalls ?? [];
  const product = message.product;

  return (
    <div className={cn("flex w-full flex-col", outgoing ? "items-end" : "items-start")}>
      <div
        className={cn(
          "relative max-w-[86%] rounded-2xl px-3.5 py-2 text-sm shadow-sm sm:max-w-[72%]",
          !outgoing && "rounded-ss-md bg-surface",
          isBot && "rounded-se-md bg-[#EDE6FF]",
          isStaff && "rounded-se-md bg-[#DFF3FF]",
        )}
      >
        {outgoing ? (
          <p className={cn("mb-0.5 flex items-center gap-1 text-[11px] font-medium", isBot ? "text-primary" : "text-[#0369A1]")}>
            {isBot ? <Bot className="size-3" /> : null}
            {isBot ? t("sender.bot") : message.senderName || t("sender.staff")}
          </p>
        ) : null}

        {message.type === "image" && message.mediaUrl ? (
          <a href={message.mediaUrl} target="_blank" rel="noreferrer" className="mb-1.5 block overflow-hidden rounded-xl">
            <img src={message.mediaUrl} alt={t("media.image")} className="max-h-72 w-full object-cover" loading="lazy" />
          </a>
        ) : null}

        {message.type === "audio" ? (
          <div className="mb-1 flex items-center gap-2 text-xs text-subtle">
            <span className="flex size-7 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Mic className="size-3.5" />
            </span>
            {t("media.voiceNote")}
          </div>
        ) : null}

        {message.type === "location" ? (
          <div className="mb-1 flex items-center gap-2 text-xs text-subtle">
            <MapPin className="size-4 text-primary" />
            {t("media.location")}
          </div>
        ) : null}

        {product ? (
          <div className="mb-1.5 flex w-[240px] max-w-full gap-3 rounded-xl bg-surface/80 p-2">
            <div className="size-16 shrink-0 overflow-hidden rounded-lg bg-canvas">
              {product.imageUrl ? <img src={product.imageUrl} alt="" className="size-full object-cover" loading="lazy" /> : null}
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-[13px] font-medium leading-snug">{locale === "ar" && product.nameAr ? product.nameAr : product.name}</p>
              <p className="tabular mt-1 text-xs text-subtle">{formatMoney(product.price, currency, locale)}</p>
            </div>
          </div>
        ) : null}

        {message.transcript ? (
          <div>
            <p className="text-[11px] text-subtle">{t("media.transcript")}</p>
            <p className="whitespace-pre-wrap break-words leading-relaxed" dir="auto">
              {message.transcript}
            </p>
          </div>
        ) : null}
        {message.text ? (
          <p className="whitespace-pre-wrap break-words leading-relaxed" dir="auto">
            {message.text}
          </p>
        ) : null}

        <p className="tabular mt-1 flex items-center justify-end gap-2 text-[10.5px] text-subtle">
          {message.corrected ? <span className="text-good">{t("correction.done")}</span> : null}
          {formatTime(message.createdAt, locale)}
        </p>
      </div>

      {/* Staff-only details under assistant replies */}
      {isBot ? (
        <div className="mt-1 flex max-w-[86%] flex-col items-end gap-1 sm:max-w-[72%]">
          <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-[11px] text-subtle">
            {message.intent ? <span>{t("meta.intent", { intent: message.intent })}</span> : null}
            {message.latencyMs ? <span className="tabular">{t("meta.replyTime", { time: formatDuration(message.latencyMs, locale) })}</span> : null}
            {steps.length > 0 ? (
              <button
                type="button"
                onClick={() => setStepsOpen((v) => !v)}
                aria-expanded={stepsOpen}
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                <Wrench className="size-3" />
                {t("steps.toggle", { count: steps.length })}
                <ChevronDown className={cn("size-3 transition-transform", stepsOpen && "rotate-180")} />
              </button>
            ) : null}
            {message.text ? (
              <button type="button" onClick={onCorrect} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
                <PencilLine className="size-3" />
                {t("correction.open")}
              </button>
            ) : null}
          </div>
          {stepsOpen ? (
            <ul className="w-[min(100%,420px)] space-y-1.5">
              {steps.map((call) => (
                <ToolStep key={call.id} call={call} />
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
