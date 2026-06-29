"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Cat, Home, PackageSearch, PlusCircle, Utensils } from "lucide-react";

import { cn } from "@/components/ui/utils";

const navItems = [
  { href: "/app", label: "首页", icon: Home, exact: true },
  { href: "/app/inventory", label: "库存", icon: PackageSearch },
  { href: "/app/inbound", label: "入库", icon: PlusCircle },
  { href: "/app/consume", label: "消耗", icon: Utensils },
  { href: "/app/cats", label: "猫咪", icon: Cat },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 shadow-[0_-10px_30px_rgba(24,24,27,0.08)] backdrop-blur"
      aria-label="主导航"
    >
      <div className="mx-auto grid w-full max-w-md grid-cols-5 gap-1 md:max-w-2xl">
        {navItems.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-2 text-[11px] font-semibold transition",
                active
                  ? "border border-sky-100 bg-sky-50 text-sky-700 shadow-sm"
                  : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950",
              )}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
