import {
  AlertTriangle,
  Bell,
  Cat,
  ClipboardList,
  PackagePlus,
  PackageSearch,
  ShieldAlert,
  Settings,
  ShoppingCart,
  Utensils,
} from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { Badge, HealthSeverityBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CatCard, ItemCard } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatQuantity, movementLabel } from "@/components/inventory/status-badges";
import { getDashboardData } from "@/server/queries/dashboard";

const quickActions = [
  { href: "/app/inbound", label: "入库", icon: PackagePlus },
  { href: "/app/consume", label: "消耗", icon: Utensils },
  { href: "/app/health/new", label: "健康", icon: ClipboardList },
  { href: "/app/shopping", label: "补货", icon: ShoppingCart },
];

export default async function AppDashboardPage() {
  const data = await getDashboardData();
  const { context } = data;
  const canWrite = context.role !== "viewer";
  const timeZone = context.household.timezone;

  return (
    <div className="grid min-w-0 gap-5">
      <PageHeader
        eyebrow="首页"
        title="今天要处理什么？"
        description={`${context.household.name} · ${context.user.name || context.user.email} · ${timeZone}`}
        action={
          <ButtonLink href="/app/settings" tone="secondary" size="sm">
            <Settings className="h-4 w-4" aria-hidden="true" />
            设置
          </ButtonLink>
        }
      />

      <section className="grid grid-cols-2 gap-3">
        <MetricCard
          href="/app/inventory/low-stock"
          icon={<PackageSearch className="h-4 w-4 text-orange-600" aria-hidden="true" />}
          label="低库存"
          value={data.lowStockCount}
          meta="需检查库存"
        />
        <MetricCard
          href="/app/shopping"
          icon={<ShoppingCart className="h-4 w-4 text-orange-600" aria-hidden="true" />}
          label="待补货"
          value={data.shoppingNeeded}
          meta="补货清单"
        />
        <MetricCard
          href="/app/inventory/expiring"
          icon={<AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />}
          label="临期"
          value={data.expiringCount}
          meta={`${context.household.expirationWarningDays} 天内`}
        />
        <MetricCard
          href="/app/inventory/expiring"
          icon={<ShieldAlert className="h-4 w-4 text-red-600" aria-hidden="true" />}
          label="已过期"
          value={data.expiredCount}
          meta="优先处理"
        />
        <MetricCard
          href="/app/notifications"
          icon={<Bell className="h-4 w-4 text-sky-600" aria-hidden="true" />}
          label="未读通知"
          value={data.unreadNotifications}
          meta="站内提醒"
          wide
        />
      </section>

      {canWrite ? (
        <section className="grid grid-cols-4 gap-2">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="flex min-w-0 flex-col items-center gap-2 rounded-2xl border border-zinc-200 bg-white px-2 py-3 text-center text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-zinc-950 text-white">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="max-w-full truncate">{action.label}</span>
              </Link>
            );
          })}
        </section>
      ) : (
        <Card>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-zinc-950">只读模式</h2>
              <p className="mt-1 text-sm leading-6 text-zinc-600">当前角色可以查看数据，写入操作已隐藏。</p>
            </div>
            <Badge>viewer</Badge>
          </div>
        </Card>
      )}

      <section className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-zinc-950">库存概览</h2>
          <Link href="/app/inventory" className="text-sm font-semibold text-zinc-600">
            查看全部
          </Link>
        </div>
        {data.lowStockCount + data.expiringCount + data.expiredCount === 0 ? (
          <EmptyState
            title="库存状态正常"
            description="没有低库存、临期或已过期提醒。"
            actionHref={canWrite ? "/app/inbound" : undefined}
            actionLabel={canWrite ? "记录入库" : undefined}
          />
        ) : (
          <div className="grid gap-3">
            {data.lowStockCount > 0 ? (
              <ItemCard
                title={`${data.lowStockCount} 个物品需要补货`}
                eyebrow="低库存"
                meta="库存为 0 或低于阈值的 active 物品。"
                href="/app/inventory/low-stock"
                badges={<Badge tone="orange">低库存</Badge>}
              />
            ) : null}
            {data.expiringCount > 0 ? (
              <ItemCard
                title={`${data.expiringCount} 个批次即将过期`}
                eyebrow="临期"
                meta={`按 ${context.household.expirationWarningDays} 天提醒窗口计算。`}
                href="/app/inventory/expiring"
                badges={<Badge tone="amber">临期</Badge>}
              />
            ) : null}
            {data.expiredCount > 0 ? (
              <ItemCard
                title={`${data.expiredCount} 个批次已过期`}
                eyebrow="已过期"
                meta="建议尽快丢弃或复核。"
                href="/app/inventory/expiring"
                badges={<Badge tone="destructive">已过期</Badge>}
              />
            ) : null}
          </div>
        )}
      </section>

      <section className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-zinc-950">猫咪状态</h2>
          <Link href="/app/cats" className="text-sm font-semibold text-zinc-600">
            猫咪档案
          </Link>
        </div>
        {data.cats.length === 0 ? (
          <CatCard name="还没有猫咪" meta="创建猫咪档案后会显示最近状态" status={<Badge>空</Badge>} />
        ) : (
          <div className="grid gap-3">
            {data.cats.map((cat) => (
              <CatCard
                key={cat.id}
                name={cat.name}
                meta={cat.currentStatus || "暂无状态备注"}
                href={`/app/cats/${cat.id}`}
                status={<Badge tone={cat.currentStatus ? "blue" : "neutral"}>{cat.currentStatus ? "状态" : "档案"}</Badge>}
              />
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-zinc-950">最近库存变动</h2>
          <Link href="/app/inventory" className="text-sm font-semibold text-zinc-600">
            库存
          </Link>
        </div>
        {data.movements.length === 0 ? (
          <ItemCard
            title="暂无库存流水"
            eyebrow="最近操作"
            meta="入库、消耗、调整和丢弃记录会出现在这里。"
            badges={<Badge>空</Badge>}
          />
        ) : (
          <div className="grid gap-3">
            {data.movements.map((movement) => (
              <ItemCard
                key={movement.id}
                title={movement.itemName}
                eyebrow={movementLabel(movement.type)}
                meta={`${formatDashboardDate(movement.createdAt, timeZone)} · ${formatQuantity(
                  movement.quantity,
                  movement.unit,
                )}`}
                href={`/app/items/${movement.itemId}`}
                badges={<MovementBadge type={movement.type} />}
              />
            ))}
          </div>
        )}
      </section>

      <section className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-zinc-950">最近健康事件</h2>
          <Link href="/app/health/new" className="text-sm font-semibold text-zinc-600">
            记录健康
          </Link>
        </div>
        {data.healthEvents.length === 0 ? (
          <EmptyState title="暂无健康事件" description="呕吐、软便、用药和就医记录会显示在这里。" />
        ) : (
          <div className="grid gap-3">
            {data.healthEvents.map((event) => (
              <ItemCard
                key={event.id}
                title={event.title}
                eyebrow={event.catName}
                meta={`${formatDashboardDate(event.occurredAt, timeZone)} · ${event.severity ?? "未分级"}`}
                href={`/app/cats/${event.catId}`}
                badges={<HealthSeverityBadge severity={event.severity} />}
              />
            ))}
          </div>
        )}
      </section>

      <section className="grid grid-cols-2 gap-3">
        <ButtonLink href="/app/inventory/low-stock" tone="secondary" fullWidth>
          低库存
        </ButtonLink>
        <ButtonLink href="/app/inventory/expiring" tone="secondary" fullWidth>
          临期/过期
        </ButtonLink>
      </section>

      <section className="pb-2">
        <Link
          href="/app/cats"
          className="flex min-w-0 items-center justify-between rounded-2xl bg-zinc-950 px-4 py-4 text-white shadow-sm"
        >
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">猫咪档案</span>
            <span className="mt-1 block truncate text-xs text-zinc-300">偏好和健康事件入口</span>
          </span>
          <Cat className="h-5 w-5 shrink-0" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  meta,
  href,
  wide = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  meta: string;
  href: string;
  wide?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`block min-w-0 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 ${
        wide ? "col-span-2" : ""
      }`}
    >
      <div className="flex items-center gap-2 text-sm font-semibold text-zinc-600">
        {icon}
        <span className="min-w-0 truncate">{label}</span>
      </div>
      <p className="mt-3 text-3xl font-bold text-zinc-950">{value}</p>
      <p className="mt-1 truncate text-xs text-zinc-500">{meta}</p>
    </Link>
  );
}

function MovementBadge({ type }: { type: string }) {
  if (type === "consume") return <Badge tone="orange">消耗</Badge>;
  if (type === "discard") return <Badge tone="destructive">丢弃</Badge>;
  if (type === "adjust" || type === "correction") return <Badge tone="amber">调整</Badge>;
  if (type === "open") return <Badge tone="blue">开封</Badge>;
  return <Badge tone="success">入库</Badge>;
}

function formatDashboardDate(value: Date | string, timeZone: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(value));
}
