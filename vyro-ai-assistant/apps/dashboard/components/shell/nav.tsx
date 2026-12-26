"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpenCheck,
  Gem,
  Inbox,
  LayoutDashboard,
  MapPin,
  MessageSquareText,
  Settings,
  Tags,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { BrandMark } from "./brand-mark";
import { useShell } from "./context";

interface NavItem {
  href: string;
  key: string;
  icon: LucideIcon;
  adminOnly?: boolean;
}

const GROUPS: { key: string; items: NavItem[] }[] = [
  {
    key: "today",
    items: [
      { href: "/", key: "overview", icon: LayoutDashboard },
      { href: "/inbox", key: "inbox", icon: Inbox },
    ],
  },
  {
    key: "teach",
    items: [
      { href: "/instructions", key: "instructions", icon: MessageSquareText },
      { href: "/answers", key: "answers", icon: BookOpenCheck },
    ],
  },
  {
    key: "store",
    items: [
      { href: "/products", key: "products", icon: Gem },
      { href: "/offers", key: "offers", icon: Tags },
      { href: "/delivery-zones", key: "deliveryZones", icon: MapPin },
    ],
  },
  {
    key: "grow",
    items: [
      { href: "/automations", key: "automations", icon: Zap },
      { href: "/analytics", key: "analytics", icon: BarChart3 },
    ],
  },
  { key: "admin", items: [{ href: "/settings", key: "settings", icon: Settings, adminOnly: true }] },
];

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const { user, branding, needsHuman } = useShell();

  return (
    <div className="flex h-full flex-col">
      <Link href="/" onClick={onNavigate} className="flex items-center gap-3 px-5 pb-5 pt-6">
        <BrandMark branding={branding} />
        <span className="min-w-0">
          <span className="block truncate font-display text-[15px] font-semibold leading-tight">{branding.storeName}</span>
          <span className="block truncate text-xs text-subtle">{t("tagline")}</span>
        </span>
      </Link>

      <nav className="scroll-thin flex-1 overflow-y-auto px-3 pb-6" aria-label={t("label")}>
        {GROUPS.map((group) => {
          const items = group.items.filter((i) => !i.adminOnly || user.role === "admin");
          if (items.length === 0) return null;
          return (
            <div key={group.key} className="mt-5 first:mt-1">
              <p className="mb-1.5 px-3 text-xs text-subtle">{t(`groups.${group.key}`)}</p>
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                          active ? "bg-primary/[0.08] font-medium text-primary" : "text-ink/80 hover:bg-ink/[0.04] hover:text-ink",
                        )}
                      >
                        {active ? <span aria-hidden className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-brand" /> : null}
                        <Icon className="size-[18px] shrink-0" strokeWidth={active ? 2.2 : 1.8} />
                        <span className="min-w-0 flex-1 truncate">{t(`items.${item.key}`)}</span>
                        {item.key === "inbox" && needsHuman > 0 ? (
                          <span
                            className="tabular inline-flex min-w-5 items-center justify-center rounded-full bg-bad px-1.5 text-[11px] font-semibold leading-5 text-white"
                            aria-label={t("needsHumanCount", { count: needsHuman })}
                          >
                            {needsHuman}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
    </div>
  );
}
