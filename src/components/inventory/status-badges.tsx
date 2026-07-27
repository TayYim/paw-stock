import type { InventoryBadgeStatus } from "@/server/queries/inventory";

import { Badge } from "@/components/ui/badge";

export function LowStockBadge({
  reason,
}: {
  reason: "out_of_stock" | "low_stock" | null;
}) {
  if (!reason) return null;

  if (reason === "out_of_stock") {
    return <Badge tone="outOfStock">缺货</Badge>;
  }

  return <Badge tone="lowStock">低库存</Badge>;
}

export function ExpirationBadge({
  status,
  daysUntilExpiration,
}: {
  status: InventoryBadgeStatus;
  daysUntilExpiration: number | null;
}) {
  if (status === "expired") {
    const days = Math.abs(daysUntilExpiration ?? 0);
    return <Badge tone="expired">已过期 {days} 天</Badge>;
  }

  if (status === "expiring") {
    return <Badge tone="expiring">临期 {daysUntilExpiration ?? 0} 天</Badge>;
  }

  return null;
}

export function RoleBadge({ role }: { role: string }) {
  const label = {
    owner: "屋主",
    admin: "管理员",
    member: "成员",
    viewer: "只读",
  }[role] ?? role;

  if (role === "viewer") return <Badge tone="viewer">{label}</Badge>;
  if (role === "admin" || role === "owner") return <Badge tone="admin">{label}</Badge>;
  return <Badge tone="normal">{label}</Badge>;
}

export function formatQuantity(value: string, unit?: string | null) {
  const parsed = Number(value);
  const normalized = Number.isFinite(parsed)
    ? new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 3 }).format(parsed)
    : value;

  return unit ? `${normalized} ${unit}` : normalized;
}

export function formatDate(value: string | Date | null | undefined, fallback = "未记录") {
  if (!value) return fallback;
  const date = value instanceof Date ? value : new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return fallback;
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function movementLabel(type: string) {
  return (
    {
      inbound: "入库",
      consume: "消耗",
      adjust: "调整",
      discard: "丢弃",
      correction: "修正",
      open: "开封",
    }[type] ?? type
  );
}

export function preferenceLabel(label: string | null) {
  return (
    {
      love: "超爱",
      like: "喜欢",
      neutral: "普通",
      dislike: "不喜欢",
      refuse: "拒吃",
      unknown: "未知",
    }[label ?? "unknown"] ?? "未知"
  );
}
