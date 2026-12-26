"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BellRing, Languages, LogOut, Menu, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Branding, ConversationListItem } from "@vyro/core/browser";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TooltipProvider } from "@/components/ui/tooltip";
import { logout, setLocale } from "@/lib/actions";
import { api } from "@/lib/api";
import { chatState, isPhoneNumber } from "@/lib/conversations";
import { SocketProvider, useSocket, useSocketEvent } from "@/lib/socket";
import { cn, initials } from "@/lib/utils";
import { BrandMark } from "./brand-mark";
import { ShellContext, type ShellUser } from "./context";
import { SidebarNav } from "./nav";

function LiveDot() {
  const { connected } = useSocket();
  const t = useTranslations("shell");
  return (
    <span className="hidden items-center gap-2 text-xs text-subtle sm:inline-flex" title={connected ? t("liveOn") : t("liveOff")}>
      <span className={cn("size-2 rounded-full", connected ? "bg-good" : "bg-ink/25")} />
      {connected ? t("liveOn") : t("liveOff")}
    </span>
  );
}

function HandoverWatcher({ onChange }: { onChange: () => void }) {
  const t = useTranslations("shell");
  const router = useRouter();
  useSocketEvent("handover:new", ({ handover }) => {
    onChange();
    toast(t("handoverToastTitle", { name: handover.customerName || (isPhoneNumber(handover.customerPhone) ? handover.customerPhone : t("aCustomer")) }), {
      description: handover.reason,
      icon: <BellRing className="size-4 text-bad" />,
      duration: 12_000,
      action: { label: t("openChat"), onClick: () => router.push(`/inbox?c=${handover.conversationId}`) },
    });
  });
  useSocketEvent("conversation:updated", () => onChange());
  return null;
}

export function AppShell({
  user,
  branding,
  currency,
  children,
}: {
  user: ShellUser;
  branding: Branding;
  currency: string;
  children: React.ReactNode;
}) {
  const t = useTranslations("shell");
  const locale = useLocale();
  const router = useRouter();
  const [drawer, setDrawer] = React.useState(false);
  const [needsHuman, setNeedsHuman] = React.useState(0);
  const [pending, startTransition] = React.useTransition();

  const refreshNeedsHuman = React.useCallback(() => {
    api<ConversationListItem[]>("/conversations?filter=needs_human")
      .then((list) => setNeedsHuman(list.filter((c) => chatState(c) === "waiting").length))
      .catch(() => undefined);
  }, []);

  // Coalesce bursts of realtime events into one refresh.
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleRefresh = React.useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(refreshNeedsHuman, 400);
  }, [refreshNeedsHuman]);

  React.useEffect(() => {
    refreshNeedsHuman();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [refreshNeedsHuman]);

  const switchLocale = () => {
    const next = locale === "ar" ? "en" : "ar";
    startTransition(async () => {
      await setLocale(next);
      router.refresh();
    });
  };

  const value = React.useMemo(
    () => ({ user, branding, currency, needsHuman, refreshNeedsHuman: scheduleRefresh }),
    [user, branding, currency, needsHuman, scheduleRefresh],
  );

  return (
    <ShellContext.Provider value={value}>
      <SocketProvider>
        <TooltipProvider>
          <HandoverWatcher onChange={scheduleRefresh} />
          <div className="flex min-h-dvh">
            <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 border-e border-line bg-surface lg:block">
              <SidebarNav />
            </aside>

            <Dialog open={drawer} onOpenChange={setDrawer}>
              <DialogContent variant="side-start" closeLabel={t("closeMenu")} className="p-0">
                <DialogTitle className="sr-only">{t("menu")}</DialogTitle>
                <SidebarNav onNavigate={() => setDrawer(false)} />
              </DialogContent>
            </Dialog>

            <div className="flex min-w-0 flex-1 flex-col lg:ps-64">
              <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line bg-canvas/85 px-3 backdrop-blur sm:px-6 lg:px-10">
                <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setDrawer(true)} aria-label={t("menu")}>
                  <Menu />
                </Button>
                <div className="flex min-w-0 items-center gap-2 lg:hidden">
                  <BrandMark branding={branding} className="size-7 rounded-lg text-sm" />
                  <span className="truncate font-display text-sm font-semibold">{branding.storeName}</span>
                </div>
                <div className="flex-1" />
                <LiveDot />
                <Button variant="ghost" size="sm" onClick={switchLocale} disabled={pending} className="gap-1.5" aria-label={t("switchLanguage")}>
                  <Languages />
                  <span lang={locale === "ar" ? "en" : "ar"}>{locale === "ar" ? "English" : "العربية"}</span>
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="inline-flex size-9 items-center justify-center rounded-full bg-primary/10 text-[13px] font-semibold text-primary transition-colors hover:bg-primary/20"
                      aria-label={t("account")}
                    >
                      {initials(user.name, "U")}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuLabel>
                      <span className="block text-sm font-medium text-ink">{user.name}</span>
                      <span className="block truncate text-xs rtl:text-right" dir="ltr">
                        {user.email}
                      </span>
                    </DropdownMenuLabel>
                    <DropdownMenuItem disabled>
                      <UserRound />
                      {user.role === "admin" ? t("roleAdmin") : t("roleAgent")}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => void logout()}>
                      <LogOut className="rtl:-scale-x-100" />
                      {t("signOut")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </header>
              <main className="min-w-0 flex-1">{children}</main>
            </div>
          </div>
        </TooltipProvider>
      </SocketProvider>
    </ShellContext.Provider>
  );
}
