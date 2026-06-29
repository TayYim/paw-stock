import { cn } from "@/components/ui/utils";

type BadgeTone =
  | "neutral"
  | "success"
  | "amber"
  | "orange"
  | "destructive"
  | "blue"
  | "normal"
  | "lowStock"
  | "outOfStock"
  | "expiring"
  | "expired"
  | "critical"
  | "admin"
  | "viewer";

const badgeToneClasses: Record<BadgeTone, string | undefined> = {
  neutral: "border-zinc-200 bg-zinc-100 text-zinc-700",
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  orange: "border-orange-200 bg-orange-50 text-orange-700",
  destructive: "border-red-200 bg-red-50 text-red-700",
  blue: "border-sky-200 bg-sky-50 text-sky-700",
  normal: undefined,
  lowStock: undefined,
  outOfStock: undefined,
  expiring: undefined,
  expired: undefined,
  critical: undefined,
  admin: undefined,
  viewer: undefined,
};

const pawBadgeToneStyles: Partial<Record<BadgeTone, React.CSSProperties>> = {
  normal: { background: "#E2F3E5", color: "#2E7D4F", borderColor: "#CDE8D3" },
  lowStock: { background: "#FFE9D8", color: "#C2591C", borderColor: "#FFD6B6" },
  outOfStock: { background: "#FFE9D8", color: "#C2591C", borderColor: "#FFD6B6" },
  expiring: { background: "#FFF0C9", color: "#A9790B", borderColor: "#F4D891" },
  expired: { background: "#FBDADA", color: "#C53A30", borderColor: "#F3B7B1" },
  critical: { background: "#FBDADA", color: "#C53A30", borderColor: "#F3B7B1" },
  admin: { background: "#E2ECFF", color: "#3A66B0", borderColor: "#C9D9FF" },
  viewer: { background: "#EFE7DE", color: "#8A7766", borderColor: "#DFD0C1" },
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
      style={pawBadgeToneStyles[tone]}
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
  if (state === "expired") return <Badge tone="expired">已过期</Badge>;
  if (state === "expiring") return <Badge tone="expiring">临期</Badge>;
  return <Badge tone="normal">新鲜</Badge>;
}

export function LowStockBadge({ severe = false }: { severe?: boolean }) {
  return <Badge tone={severe ? "outOfStock" : "lowStock"}>{severe ? "严重低库存" : "低库存"}</Badge>;
}

export function HealthSeverityBadge({ severity }: { severity?: "low" | "medium" | "high" | null }) {
  if (severity === "high") return <Badge tone="critical">严重健康事件</Badge>;
  if (severity === "medium") return <Badge tone="expiring">需观察</Badge>;
  if (severity === "low") return <Badge tone="admin">轻微记录</Badge>;
  return <Badge tone="neutral">未分级</Badge>;
}
