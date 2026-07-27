"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ShellBadgeClient } from "@/components/layout/shell-badge-client";
import { MaterialSymbol, PAW_MATERIAL_SYMBOLS } from "@/components/ui/material-symbol";
import { cn } from "@/components/ui/utils";
import type { ShellData } from "@/server/queries/shell";

export const MAIN_NAV_ITEMS = [
  { href: "/app", label: "首页", icon: PAW_MATERIAL_SYMBOLS.navHome, exact: true, badge: "notifications" },
  { href: "/app/inventory", label: "库存", icon: PAW_MATERIAL_SYMBOLS.navInventory },
  { href: "/app/inbound", label: "入库", icon: PAW_MATERIAL_SYMBOLS.navInbound },
  { href: "/app/consume", label: "消耗", icon: PAW_MATERIAL_SYMBOLS.navConsume },
  { href: "/app/cats", label: "猫咪", icon: PAW_MATERIAL_SYMBOLS.navCats, badge: "notifications" },
] satisfies Array<{
  href: string;
  label: string;
  icon: string;
  exact?: boolean;
  badge?: "notifications";
}>;

export function BottomNav({
  shellData = { unreadNotifications: 0, shoppingNeeded: 0 },
}: {
  shellData?: ShellData;
}) {
  const pathname = usePathname();

  return (
    <nav
      data-paw-bottom-nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--paw-border)] bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 shadow-[0_-10px_30px_rgba(214,140,84,0.14)] backdrop-blur lg:hidden"
      aria-label="主导航"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
        {MAIN_NAV_ITEMS.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-2 text-[11px] font-semibold transition",
                active
                  ? "paw-nav-active text-[var(--paw-primary-deep)] shadow-sm"
                  : "text-[var(--paw-muted)] hover:bg-[var(--paw-tint)] hover:text-[var(--paw-primary-deep)]",
              )}
            >
              <span className="relative">
                <MaterialSymbol icon={item.icon} fill={active} className="text-[1.35rem]" />
                {item.badge === "notifications" ? (
                  <ShellBadgeClient
                    initialUnread={shellData.unreadNotifications}
                    className="absolute -right-2 -top-1"
                  />
                ) : null}
              </span>
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
