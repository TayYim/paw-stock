import { PackageOpen } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/components/ui/utils";

export function EmptyState({
  title,
  description,
  actionHref,
  actionLabel,
  icon,
  className,
}: {
  title: string;
  description?: string;
  actionHref?: string;
  actionLabel?: string;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid min-w-0 place-items-center gap-3 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-8 text-center",
        className,
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-zinc-500 shadow-sm">
        {icon ?? <PackageOpen className="h-5 w-5" aria-hidden="true" />}
      </div>
      <div className="min-w-0">
        <h3 className="text-base font-semibold text-zinc-950">{title}</h3>
        {description ? (
          <p className="mt-1 max-w-xs text-sm leading-6 text-zinc-600">{description}</p>
        ) : null}
      </div>
      {actionHref && actionLabel ? (
        <ButtonLink href={actionHref} tone="secondary" size="sm">
          {actionLabel}
        </ButtonLink>
      ) : null}
    </div>
  );
}
