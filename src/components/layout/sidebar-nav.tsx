"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ShellBadgeClient } from "@/components/layout/shell-badge-client";
import { MaterialSymbol, PAW_MATERIAL_SYMBOLS, type PawMaterialSymbolName } from "@/components/ui/material-symbol";
import { cn } from "@/components/ui/utils";
import type { ShellData } from "@/server/queries/shell";

export type ShellNavItem = {
  href: string;
  label: string;
  icon: PawMaterialSymbolName;
  exact?: boolean;
  badge?: "notifications" | "shopping";
};

export const SIDEBAR_NAV_ITEMS: ShellNavItem[] = [
  { href: "/app", label: "首页", icon: PAW_MATERIAL_SYMBOLS.navHome, exact: true },
  { href: "/app/inventory", label: "库存", icon: PAW_MATERIAL_SYMBOLS.navInventory },
  { href: "/app/inbound", label: "入库", icon: PAW_MATERIAL_SYMBOLS.navInbound },
  { href: "/app/consume", label: "消耗", icon: PAW_MATERIAL_SYMBOLS.navConsume },
  { href: "/app/cats", label: "猫咪", icon: PAW_MATERIAL_SYMBOLS.navCats },
  { href: "/app/inventory/expiring", label: "临期", icon: PAW_MATERIAL_SYMBOLS.expiring },
  { href: "/app/shopping", label: "补货", icon: PAW_MATERIAL_SYMBOLS.shopping, badge: "shopping" },
  { href: "/app/notifications", label: "通知", icon: PAW_MATERIAL_SYMBOLS.notifications, badge: "notifications" },
  { href: "/app/settings", label: "设置", icon: PAW_MATERIAL_SYMBOLS.settings },
];

export function SidebarNav({ shellData }: { shellData: ShellData }) {
  const pathname = usePathname();

  return (
    <nav className="space-y-1" aria-label="侧边导航">
      {SIDEBAR_NAV_ITEMS.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-2xl px-3 text-sm font-bold transition",
              active
                ? "paw-nav-active text-[var(--paw-primary-deep)]"
                : "text-[var(--paw-muted)] hover:bg-[var(--paw-tint)] hover:text-[var(--paw-primary-deep)]",
            )}
          >
            <MaterialSymbol icon={item.icon} fill={active} />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {item.badge === "notifications" ? (
              <ShellBadgeClient initialUnread={shellData.unreadNotifications} />
            ) : null}
            {item.badge === "shopping" && shellData.shoppingNeeded > 0 ? (
              <span
                aria-label={`待补货 ${shellData.shoppingNeeded}`}
                className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--paw-amber)] px-1 text-[10px] font-bold leading-none text-white"
              >
                {shellData.shoppingNeeded > 99 ? "99+" : shellData.shoppingNeeded}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
