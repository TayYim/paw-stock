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
        "w-full min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm",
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
        {eyebrow ? <p className="truncate text-xs font-medium text-zinc-500">{eyebrow}</p> : null}
        <h3 className="mt-1 truncate text-base font-semibold text-zinc-950">{title}</h3>
        {meta ? <p className="mt-1 line-clamp-2 text-sm leading-5 text-zinc-600">{meta}</p> : null}
      </div>
      {badges ? <div className="flex shrink-0 flex-col items-end gap-1">{badges}</div> : null}
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50"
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
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-zinc-900 text-lg font-bold text-white">
        {initials}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="truncate text-base font-semibold text-zinc-950">{name}</h3>
          {status}
        </div>
        {meta ? <p className="mt-1 truncate text-sm text-zinc-600">{meta}</p> : null}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50"
      >
        {body}
      </Link>
    );
  }

  return <Card>{body}</Card>;
}
