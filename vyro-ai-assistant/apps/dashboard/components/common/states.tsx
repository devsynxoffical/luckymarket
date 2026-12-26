"use client";

import * as React from "react";
import { CloudOff, RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      {icon ? (
        <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-primary/[0.08] text-primary [&_svg]:size-5">{icon}</div>
      ) : null}
      <p className="font-display text-base font-semibold">{title}</p>
      {description ? <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-subtle">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function useErrorMessage() {
  const t = useTranslations("common");
  return React.useCallback(
    (err: unknown): string => {
      const e = err as ApiError | undefined;
      if (!e || e.status === 0 || e.message === "network") return t("errors.network");
      if (e.status === 502) return t("errors.unreachable");
      if (e.status === 403) return t("errors.forbidden");
      if (e.status === 404) return t("errors.notFound");
      return e.message || t("errors.generic");
    },
    [t],
  );
}

export function ErrorState({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  const t = useTranslations("common");
  const message = useErrorMessage()(error);
  return (
    <EmptyState
      className={className}
      icon={<CloudOff />}
      title={t("errors.loadTitle")}
      description={message}
      action={
        onRetry ? (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RotateCw />
            {t("retry")}
          </Button>
        ) : undefined
      }
    />
  );
}

export function ListSkeleton({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)} aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-14 w-full rounded-xl" />
      ))}
    </div>
  );
}
