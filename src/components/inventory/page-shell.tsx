import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Boxes, ScanBarcode } from "lucide-react";

import { RoleBadge } from "@/components/inventory/status-badges";
import type { UserContext } from "@/lib/session";

export function InventoryPageShell({
  context,
  title,
  description,
  backHref,
  actions,
  children,
}: {
  context: UserContext;
  title: string;
  description?: string;
  backHref?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid min-w-0 gap-5 pb-2">
      <header className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {backHref ? (
              <Link
                href={backHref}
                className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-slate-500"
              >
                <ArrowLeft className="size-4" />
                返回
              </Link>
            ) : null}
            <p className="text-sm font-medium text-slate-500">{context.household.name}</p>
            <h1 className="mt-1 text-2xl font-bold tracking-normal text-slate-950">{title}</h1>
            {description ? <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p> : null}
          </div>
          <RoleBadge role={context.role} />
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </header>
      {children}
    </div>
  );
}

export function PageActionLink({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
}) {
  const classes =
    variant === "primary"
      ? "bg-slate-950 text-white"
      : "border border-slate-200 bg-white text-slate-700";

  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold shadow-sm ${classes}`}
    >
      {children}
    </Link>
  );
}

export function SectionTitle({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div>
      <h2 className="text-base font-bold text-slate-950">{title}</h2>
      {description ? <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p> : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  href,
  actionLabel,
}: {
  title: string;
  description: string;
  href?: string;
  actionLabel?: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center shadow-sm">
      <Boxes className="mx-auto size-9 text-slate-400" />
      <h3 className="mt-3 text-base font-bold text-slate-950">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
      {href && actionLabel ? (
        <Link
          href={href}
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}

export function ScannerHint() {
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">
      <ScanBarcode className="size-5 text-slate-500" />
      <span>支持扫码查找，也可以手动输入包装条码。</span>
    </div>
  );
}
