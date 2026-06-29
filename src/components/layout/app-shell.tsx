import Link from "next/link";
import { Bell, Check, Settings } from "lucide-react";

import { BottomNav } from "@/components/layout/bottom-nav";
import { Badge } from "@/components/ui/badge";
import type { UserContext } from "@/lib/session";
import { switchActiveHouseholdAction } from "@/server/actions/settings";

const roleLabel: Record<UserContext["role"], string> = {
  owner: "拥有者",
  admin: "管理员",
  member: "成员",
  viewer: "只读",
};

export function AppShell({
  context,
  children,
}: {
  context: UserContext;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh overflow-x-hidden bg-zinc-50 text-zinc-950">
      <a href="#main-content" className="skip-link">
        跳到主要内容
      </a>
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-md items-center justify-between gap-3 px-4 py-3 md:max-w-3xl lg:max-w-5xl xl:max-w-6xl">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-zinc-500">Paw Stock｜猫用品管家</p>
            <div className="mt-1 flex min-w-0 items-center gap-2">
              <h1 className="truncate text-lg font-bold text-zinc-950">{context.household.name}</h1>
              <Badge tone={context.role === "viewer" ? "neutral" : "blue"}>{roleLabel[context.role]}</Badge>
            </div>
            {context.availableHouseholds.length > 1 ? (
              <form action={switchActiveHouseholdAction} className="mt-2 flex min-w-0 items-center gap-2">
                <input type="hidden" name="redirectTo" value="/app" />
                <select
                  name="householdId"
                  defaultValue={context.household.id}
                  aria-label="切换家庭"
                  className="h-9 min-w-0 flex-1 rounded-lg border border-zinc-200 bg-white px-2 text-sm font-semibold text-zinc-800"
                >
                  {context.availableHouseholds.map((household) => (
                    <option key={household.householdId} value={household.householdId}>
                      {household.householdName}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition hover:bg-zinc-100"
                  aria-label="应用家庭切换"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Link
              href="/app/notifications"
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950"
              aria-label="通知"
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
            </Link>
            <Link
              href="/app/settings"
              className="flex h-10 w-10 items-center justify-center rounded-2xl text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950"
              aria-label="设置"
            >
              <Settings className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-md px-4 pb-28 pt-4 md:max-w-3xl lg:max-w-5xl xl:max-w-6xl"
      >
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
