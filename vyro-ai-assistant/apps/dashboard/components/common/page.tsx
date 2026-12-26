import * as React from "react";
import { cn } from "@/lib/utils";

/** Standard page frame: width, padding and vertical rhythm. */
export function PageContainer({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mx-auto w-full max-w-[1280px] px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-9", className)} {...props} />;
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 max-w-2xl">
        <h1 className="text-[26px] font-semibold leading-tight sm:text-[30px]">{title}</h1>
        {description ? <p className="mt-2 text-sm leading-relaxed text-subtle">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function SectionTitle({ title, description, className }: { title: string; description?: string; className?: string }) {
  return (
    <div className={cn("mb-4", className)}>
      <h2 className="text-lg font-semibold leading-tight">{title}</h2>
      {description ? <p className="mt-1 text-[13px] leading-relaxed text-subtle">{description}</p> : null}
    </div>
  );
}
