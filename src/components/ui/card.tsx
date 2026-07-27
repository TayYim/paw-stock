import Link from "next/link";

import { cn } from "@/components/ui/utils";

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "paw-card w-full min-w-0 p-4",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function ItemCard({
  title,
  eyebrow,
  meta,
  badges,
  href,
}: {
  title: string;
  eyebrow?: string;
  meta?: string;
  badges?: React.ReactNode;
  href?: string;
}) {
  const body = (
    <div className="flex min-w-0 items-start justify-between gap-3">
      <div className="min-w-0">
        {eyebrow ? <p className="truncate text-xs font-medium text-[var(--paw-faint)]">{eyebrow}</p> : null}
        <h3 className="mt-1 truncate text-base font-semibold text-[var(--paw-ink)]">{title}</h3>
        {meta ? <p className="mt-1 line-clamp-2 text-sm leading-5 text-[var(--paw-muted)]">{meta}</p> : null}
      </div>
      {badges ? <div className="flex shrink-0 flex-col items-end gap-1">{badges}</div> : null}
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="paw-card block p-4 transition hover:border-[var(--paw-peach)] hover:bg-[var(--paw-canvas)]"
      >
        {body}
      </Link>
    );
  }

  return <Card>{body}</Card>;
}

export function CatCard({
  name,
  status,
  meta,
  href,
}: {
  name: string;
  status?: React.ReactNode;
  meta?: string;
  href?: string;
}) {
  const initials = name.slice(0, 1) || "猫";
  const body = (
    <div className="flex min-w-0 items-center gap-3">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[18px] bg-[var(--paw-tint)] text-lg font-bold text-[var(--paw-primary-deep)]">
        {initials}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="truncate text-base font-semibold text-[var(--paw-ink)]">{name}</h3>
          {status}
        </div>
        {meta ? <p className="mt-1 truncate text-sm text-[var(--paw-muted)]">{meta}</p> : null}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="paw-card block p-4 transition hover:border-[var(--paw-peach)] hover:bg-[var(--paw-canvas)]"
      >
        {body}
      </Link>
    );
  }

  return <Card>{body}</Card>;
}
