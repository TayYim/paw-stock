import Link from "next/link";

import { BottomNav } from "@/components/layout/bottom-nav";
import { ShellBadgeClient } from "@/components/layout/shell-badge-client";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { Badge } from "@/components/ui/badge";
import { MaterialSymbol, PAW_MATERIAL_SYMBOLS, type PawMaterialSymbolName } from "@/components/ui/material-symbol";
import type { UserContext } from "@/lib/session";
import { switchActiveHouseholdAction } from "@/server/actions/settings";
import type { ShellData } from "@/server/queries/shell";

const roleLabel: Record<UserContext["role"], string> = {
  owner: "拥有者",
  admin: "管理员",
  member: "成员",
  viewer: "只读",
};

export const HEADER_ACTION_ITEMS: Array<{ href: string; label: string; icon: PawMaterialSymbolName }> = [
  { href: "/app/notifications", label: "通知", icon: PAW_MATERIAL_SYMBOLS.notifications },
  { href: "/app/settings", label: "设置", icon: PAW_MATERIAL_SYMBOLS.settings },
];

export function AppShell({
  context,
  shellData,
  children,
}: {
  context: UserContext;
  shellData: ShellData;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh overflow-x-hidden bg-[var(--paw-canvas)] text-[var(--paw-ink)]">
      <a href="#main-content" className="skip-link">
        跳到主要内容
      </a>
      <header className="sticky top-0 z-30 border-b border-[var(--paw-border)] bg-white/95 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[var(--paw-muted)]">Paw Stock｜猫用品管家</p>
            <div className="mt-1 flex min-w-0 items-center gap-2">
              <h1 className="truncate text-lg font-bold text-[var(--paw-ink)]">{context.household.name}</h1>
              <Badge tone={context.role === "viewer" ? "viewer" : "admin"}>{roleLabel[context.role]}</Badge>
            </div>
            {context.availableHouseholds.length > 1 ? (
              <HouseholdSwitcher context={context} variant="mobile" />
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {HEADER_ACTION_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="relative flex h-11 w-11 items-center justify-center rounded-2xl text-[var(--paw-muted)] transition hover:bg-[var(--paw-tint)] hover:text-[var(--paw-primary-deep)]"
                aria-label={item.label}
              >
                <MaterialSymbol icon={item.icon} />
                {item.href === "/app/notifications" ? (
                  <ShellBadgeClient
                    initialUnread={shellData.unreadNotifications}
                    className="absolute right-1 top-1"
                  />
                ) : null}
              </Link>
            ))}
          </div>
        </div>
      </header>
      <aside
        data-paw-shell="sidebar"
        className="fixed inset-y-0 left-0 z-40 hidden w-[236px] flex-col border-r border-[var(--paw-border)] bg-white/92 px-4 py-5 shadow-[8px_0_24px_rgba(214,140,84,0.08)] backdrop-blur lg:flex"
      >
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-[18px] bg-[var(--paw-tint)] text-[var(--paw-primary-deep)]">
            <MaterialSymbol icon={PAW_MATERIAL_SYMBOLS.logo} fill className="text-[1.7rem]" />
          </span>
          <div className="min-w-0">
            <p className="paw-rounded truncate text-base font-extrabold text-[var(--paw-ink)]">Paw Stock</p>
            <p className="truncate text-xs font-semibold text-[var(--paw-muted)]">猫用品管家</p>
          </div>
        </div>

        <div className="mb-4 rounded-[18px] border border-[var(--paw-border)] bg-[var(--paw-canvas)] p-3">
          <p className="truncate text-xs font-semibold text-[var(--paw-muted)]">当前家庭</p>
          <div className="mt-1 flex min-w-0 items-center gap-2">
            <h1 className="truncate text-sm font-extrabold text-[var(--paw-ink)]">{context.household.name}</h1>
            <Badge tone={context.role === "viewer" ? "viewer" : "admin"}>{roleLabel[context.role]}</Badge>
          </div>
          {context.availableHouseholds.length > 1 ? (
            <HouseholdSwitcher context={context} variant="desktop" />
          ) : null}
        </div>

        <SidebarNav shellData={shellData} />

        <div className="mt-auto border-t border-[var(--paw-border)] pt-4">
          <p className="truncate text-sm font-bold text-[var(--paw-ink)]">{context.user.name ?? context.user.email}</p>
          <p className="truncate text-xs font-semibold text-[var(--paw-muted)]">当前登录</p>
        </div>
      </aside>
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-md px-4 pb-28 pt-4 lg:ml-[236px] lg:max-w-none lg:px-8 lg:pb-8 lg:pt-6"
      >
        {children}
      </main>
      <BottomNav shellData={shellData} />
    </div>
  );
}

function HouseholdSwitcher({
  context,
  variant,
}: {
  context: UserContext;
  variant: "mobile" | "desktop";
}) {
  return (
    <form
      action={switchActiveHouseholdAction}
      data-paw-household-switcher={variant}
      className="mt-2 flex min-w-0 items-center gap-2"
    >
      <input type="hidden" name="redirectTo" value="/app" />
      <select
        name="householdId"
        defaultValue={context.household.id}
        aria-label="切换家庭"
        className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--paw-border)] bg-white px-2 text-sm font-semibold text-[var(--paw-ink)]"
      >
        {context.availableHouseholds.map((household) => (
          <option key={household.householdId} value={household.householdId}>
            {household.householdName}
          </option>
        ))}
      </select>
      <button
        type="submit"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--paw-border)] bg-white text-[var(--paw-muted)] transition hover:bg-[var(--paw-tint)] hover:text-[var(--paw-primary-deep)]"
        aria-label="应用家庭切换"
      >
        <MaterialSymbol icon={PAW_MATERIAL_SYMBOLS.confirmed} className="text-[1.1rem]" />
      </button>
    </form>
  );
}
