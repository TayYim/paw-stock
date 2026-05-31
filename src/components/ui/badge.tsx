import { cn } from "@/components/ui/utils";

type BadgeTone =
  | "neutral"
  | "success"
  | "amber"
  | "orange"
  | "destructive"
  | "blue";

const badgeToneClasses: Record<BadgeTone, string> = {
  neutral: "border-zinc-200 bg-zinc-100 text-zinc-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  orange: "border-orange-200 bg-orange-50 text-orange-700",
  destructive: "border-red-200 bg-red-50 text-red-700",
  blue: "border-sky-200 bg-sky-50 text-sky-700",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center rounded-full border px-2.5 py-1 text-xs font-semibold leading-none",
        badgeToneClasses[tone],
        className,
      )}
    >
      <span className="min-w-0 truncate">{children}</span>
    </span>
  );
}

export function ExpirationBadge({ state }: { state: "expired" | "expiring" | "fresh" }) {
  if (state === "expired") return <Badge tone="destructive">已过期</Badge>;
  if (state === "expiring") return <Badge tone="amber">临期</Badge>;
  return <Badge tone="success">新鲜</Badge>;
}

export function LowStockBadge({ severe = false }: { severe?: boolean }) {
  return <Badge tone={severe ? "destructive" : "orange"}>{severe ? "严重低库存" : "低库存"}</Badge>;
}

export function HealthSeverityBadge({ severity }: { severity?: "low" | "medium" | "high" | null }) {
  if (severity === "high") return <Badge tone="destructive">严重健康事件</Badge>;
  if (severity === "medium") return <Badge tone="amber">需观察</Badge>;
  if (severity === "low") return <Badge tone="blue">轻微记录</Badge>;
  return <Badge tone="neutral">未分级</Badge>;
}
