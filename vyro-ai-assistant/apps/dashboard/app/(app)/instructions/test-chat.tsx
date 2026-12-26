"use client";

import * as React from "react";
import { FlaskConical, RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface TestSession {
  url: string;
  sessionId: string;
  /** Text of the unsaved instruction that only this test chat follows. */
  draft?: string;
}

/** Embeds the customer web chat so staff can try the assistant as a test customer. */
export function TestChat({
  session,
  starting,
  onStart,
  onEditDraft,
  className,
}: {
  session: TestSession | null;
  starting: boolean;
  onStart: () => void;
  /** Reopens the form of the unsaved instruction being tested. */
  onEditDraft?: () => void;
  className?: string;
}) {
  const t = useTranslations("instructions.test");
  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)}>
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4 pe-14 xl:pe-5">
        <div className="min-w-0">
          <h2 className="font-display text-[15px] font-semibold">{t("title")}</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-subtle">{t("description")}</p>
        </div>
        {session ? (
          <Button variant="outline" size="sm" onClick={onStart} loading={starting} className="shrink-0">
            {starting ? null : <RotateCw />}
            {t("restart")}
          </Button>
        ) : null}
      </div>
      {session?.draft ? (
        <div className="flex items-start gap-3 border-b border-warn/20 bg-warn/[0.07] px-5 py-2.5 text-xs leading-relaxed text-warn">
          <p className="min-w-0 flex-1" dir="auto">
            <span className="font-medium">{t("draftBanner")}</span> {session.draft}
          </p>
          {onEditDraft ? (
            <button type="button" onClick={onEditDraft} className="shrink-0 font-medium underline underline-offset-2">
              {t("backToDraft")}
            </button>
          ) : null}
        </div>
      ) : null}
      <div className="min-h-0 flex-1 bg-canvas">
        {session ? (
          <iframe
            key={session.sessionId}
            src={session.url}
            title={t("title")}
            className="size-full border-0"
            allow="microphone; clipboard-write"
          />
        ) : (
          <EmptyState
            className="h-full"
            icon={<FlaskConical />}
            title={t("emptyTitle")}
            description={t("emptyText")}
            action={
              <Button onClick={onStart} loading={starting}>
                {t("start")}
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}
