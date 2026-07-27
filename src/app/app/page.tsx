import Link from "next/link";

import { Badge, HealthSeverityBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CatCard, ItemCard } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { MaterialSymbol, PAW_MATERIAL_SYMBOLS, type PawMaterialSymbolName } from "@/components/ui/material-symbol";
import { severityLabels } from "@/components/cats/labels";
import { formatQuantity, movementLabel } from "@/components/inventory/status-badges";
import { getDashboardData } from "@/server/queries/dashboard";

const quickActions = [
  {
    href: "/app/inbound",
    label: "入库",
    icon: PAW_MATERIAL_SYMBOLS.navInbound,
  },
  {
    href: "/app/consume",
    label: "消耗",
    icon: PAW_MATERIAL_SYMBOLS.consume,
  },
  {
    href: "/app/health/new",
    label: "健康",
    icon: PAW_MATERIAL_SYMBOLS.medical,
  },
  {
    href: "/app/shopping",
    label: "补货",
    icon: PAW_MATERIAL_SYMBOLS.shopping,
  },
];

const metricCardTones = {
  orange: {
    card: "bg-[var(--paw-tint)] text-[var(--paw-primary-deep)]",
    icon: "bg-white/80 text-[var(--paw-primary-deep)]",
  },
  amber: {
    card: "bg-[#FFF0C9] text-[#A9790B]",
    icon: "bg-white/80 text-[#A9790B]",
  },
  red: {
    card: "bg-[#FBDADA] text-[var(--paw-red)]",
    icon: "bg-white/80 text-[var(--paw-red)]",
  },
  sky: {
    card: "bg-[var(--paw-role-blue-bg)] text-[var(--paw-role-blue-text)]",
    icon: "bg-white/80 text-[var(--paw-role-blue-text)]",
  },
} as const;

export default async function AppDashboardPage() {
  const data = await getDashboardData();
  const { context } = data;
  const canWrite = context.role !== "viewer";
  const timeZone = context.household.timezone;

  return (
    <div className="grid min-w-0 gap-5">
      <section
        className="paw-dashboard-hero paw-card grid gap-4 overflow-hidden p-5 text-[var(--paw-ink)]"
        style={{ background: "linear-gradient(135deg, #FFB983 0%, #FF8E54 100%)" }}
      >
        <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold text-white/80">首页</p>
            <h2 className="paw-rounded mt-1 text-2xl font-black text-white">今天要处理什么？</h2>
            <p className="mt-2 text-sm font-semibold leading-6 text-white/85">
              {context.household.name} · {context.user.name || context.user.email}
            </p>
          </div>
          <ButtonLink href="/app/settings" tone="secondary" size="sm" className="min-h-11 bg-white/90">
            <MaterialSymbol icon={PAW_MATERIAL_SYMBOLS.settings} />
            设置
          </ButtonLink>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <MetricCard
          href="/app/inventory/low-stock"
          icon={PAW_MATERIAL_SYMBOLS.navInventory}
          label="低库存"
          value={data.lowStockCount}
          meta="需检查库存"
          tone="orange"
        />
        <MetricCard
          href="/app/shopping"
          icon={PAW_MATERIAL_SYMBOLS.shopping}
          label="待补货"
          value={data.shoppingNeeded}
          meta="补货清单"
          tone="orange"
        />
        <MetricCard
          href="/app/inventory/expiring"
          icon={PAW_MATERIAL_SYMBOLS.expiring}
          label="临期"
          value={data.expiringCount}
          meta={`${context.household.expirationWarningDays} 天内`}
          tone="amber"
        />
        <MetricCard
          href="/app/inventory/expiring"
          icon={PAW_MATERIAL_SYMBOLS.error}
          label="已过期"
          value={data.expiredCount}
          meta="优先处理"
          tone="red"
        />
        <MetricCard
          href="/app/notifications"
          icon={PAW_MATERIAL_SYMBOLS.notifications}
          label="未读通知"
          value={data.unreadNotifications}
          meta="站内提醒"
          tone="sky"
          wide
        />
      </section>

      {canWrite ? (
        <section className="grid grid-cols-4 gap-2" data-paw-actions>
          {quickActions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="paw-dashboard-action paw-card flex min-h-[88px] min-w-0 flex-col items-center justify-center gap-2 px-2 py-3 text-center text-xs font-bold text-[var(--paw-ink)] transition hover:border-[var(--paw-peach)] hover:bg-[var(--paw-canvas)]"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--paw-tint)] text-[var(--paw-primary-deep)]">
                <MaterialSymbol icon={action.icon} fill />
              </span>
              <span className="max-w-full truncate">{action.label}</span>
            </Link>
          ))}
        </section>
      ) : (
        <Card>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[var(--paw-ink)]">只读模式</h2>
              <p className="mt-1 text-sm leading-6 text-[var(--paw-muted)]">当前角色可以查看数据，写入操作已隐藏。</p>
            </div>
            <Badge>只读</Badge>
          </div>
        </Card>
      )}

      <section className="grid gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[var(--paw-ink)]">库存概览</h2>
          <Link href="/app/inventory" className="flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-[var(--paw-muted)]">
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
          <h2 className="text-lg font-bold text-[var(--paw-ink)]">猫咪状态</h2>
          <Link href="/app/cats" className="flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-[var(--paw-muted)]">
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
          <h2 className="text-lg font-bold text-[var(--paw-ink)]">最近库存变动</h2>
          <Link href="/app/inventory" className="flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-[var(--paw-muted)]">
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
          <h2 className="text-lg font-bold text-[var(--paw-ink)]">最近健康事件</h2>
          <Link href="/app/health/new" className="flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-[var(--paw-muted)]">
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
                meta={`${formatDashboardDate(event.occurredAt, timeZone)} · ${dashboardSeverityLabel(
                  event.severity,
                )}`}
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
          className="flex min-w-0 items-center justify-between rounded-[var(--paw-card-radius)] bg-[var(--paw-ink)] px-4 py-4 text-white shadow-sm"
        >
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">猫咪档案</span>
            <span className="mt-1 block truncate text-xs text-white/70">偏好和健康事件入口</span>
          </span>
          <MaterialSymbol icon={PAW_MATERIAL_SYMBOLS.navCats} fill className="text-[1.4rem]" />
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
  tone,
  wide = false,
}: {
  icon: PawMaterialSymbolName;
  label: string;
  value: number;
  meta: string;
  href: string;
  tone: keyof typeof metricCardTones;
  wide?: boolean;
}) {
  const toneClass = metricCardTones[tone];

  return (
    <Link
      href={href}
      className={`paw-dashboard-metric block min-h-[116px] min-w-0 rounded-[var(--paw-card-radius)] border border-transparent p-4 shadow-[var(--paw-card-shadow)] transition ${toneClass.card} ${
        wide ? "col-span-2" : ""
      }`}
    >
      <div className="flex items-center gap-2 text-sm font-bold">
        <span className={`flex h-8 w-8 items-center justify-center rounded-full ${toneClass.icon}`}>
          <MaterialSymbol icon={icon} fill className="text-[1.1rem]" />
        </span>
        <span className="min-w-0 truncate">{label}</span>
      </div>
      <p className="paw-rounded mt-3 text-3xl font-black">{value}</p>
      <p className="mt-1 truncate text-xs font-semibold opacity-80">{meta}</p>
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

function dashboardSeverityLabel(severity: "low" | "medium" | "high" | null) {
  return severity ? severityLabels[severity] : "未分级";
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
