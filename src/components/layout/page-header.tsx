import { cn } from "@/components/ui/utils";

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        {eyebrow ? <p className="text-xs font-semibold text-zinc-500">{eyebrow}</p> : null}
        <h2 className="mt-1 text-2xl font-bold tracking-normal text-zinc-950">{title}</h2>
        {description ? <p className="mt-2 text-sm leading-6 text-zinc-600">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
