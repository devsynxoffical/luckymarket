"use client";

import * as React from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { useLocale } from "next-intl";
import { cn } from "@/lib/utils";

/** Radix menus default to dir="ltr", so the page direction is passed in. */
export function DropdownMenu(props: React.ComponentPropsWithoutRef<typeof Menu.Root>) {
  const locale = useLocale();
  return <Menu.Root dir={locale === "ar" ? "rtl" : "ltr"} {...props} />;
}
export const DropdownMenuTrigger = Menu.Trigger;

export const DropdownMenuContent = React.forwardRef<React.ElementRef<typeof Menu.Content>, React.ComponentPropsWithoutRef<typeof Menu.Content>>(
  ({ className, sideOffset = 6, ...props }, ref) => (
    <Menu.Portal>
      <Menu.Content
        ref={ref}
        sideOffset={sideOffset}
        className={cn("z-50 min-w-[190px] rounded-xl border border-line bg-surface p-1.5 shadow-pop data-[state=open]:animate-fade-in", className)}
        {...props}
      />
    </Menu.Portal>
  ),
);
DropdownMenuContent.displayName = "DropdownMenuContent";

export const DropdownMenuItem = React.forwardRef<
  React.ElementRef<typeof Menu.Item>,
  React.ComponentPropsWithoutRef<typeof Menu.Item> & { tone?: "default" | "danger" }
>(({ className, tone = "default", ...props }, ref) => (
  <Menu.Item
    ref={ref}
    className={cn(
      "flex cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:size-4",
      tone === "danger" ? "text-bad data-[highlighted]:bg-bad/10" : "text-ink data-[highlighted]:bg-primary/[0.08]",
      className,
    )}
    {...props}
  />
));
DropdownMenuItem.displayName = "DropdownMenuItem";

export function DropdownMenuLabel({ className, ...props }: React.ComponentPropsWithoutRef<typeof Menu.Label>) {
  return <Menu.Label className={cn("px-2.5 py-2 text-xs text-subtle", className)} {...props} />;
}

export function DropdownMenuSeparator({ className, ...props }: React.ComponentPropsWithoutRef<typeof Menu.Separator>) {
  return <Menu.Separator className={cn("my-1 h-px bg-line", className)} {...props} />;
}
