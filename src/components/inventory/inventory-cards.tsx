import Link from "next/link";
import type { ReactNode } from "react";
import {
  Archive,
  CalendarClock,
  MapPin,
  PackageOpen,
  Pencil,
  RotateCcw,
  Search,
  SlidersHorizontal,
  ShoppingCart,
} from "lucide-react";

import {
  adjustLotAction,
  archiveItemAction,
  discardLotAction,
  openLotAction,
} from "@/server/actions/inventory";
import { addShoppingItemAction } from "@/server/actions/shopping";
import { BarcodeBindForm } from "@/components/inventory/barcode-bind-form";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import type {
  InventoryItemCard as InventoryItemCardData,
  InventoryListFilters,
  InventoryLotCard as InventoryLotCardData,
  InventoryMovement,
  InventoryPermissionFlags,
  InventoryStatusFilter,
  ItemDetail,
} from "@/server/queries/inventory";
import {
  ExpirationBadge,
  formatDate,
  formatQuantity,
  LowStockBadge,
  movementLabel,
  preferenceLabel,
} from "@/components/inventory/status-badges";
import { getUploadUrl } from "@/app/api/upload/helpers";
import {
  getCustomFieldDisplayEntries,
  type CustomFieldDisplayDefinition,
} from "@/lib/custom-field-display";
import { ResponsiveDetailLink } from "@/components/layout/responsive-detail-link";

export function InventorySummaryCards({
  cards,
}: {
  cards: Array<{ label: string; value: number | string; tone?: "red" | "amber" | "orange" }>;
}) {
  return (
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {cards.map((card) => {
        const toneClass =
          card.tone === "red"
            ? "bg-red-50 text-red-700"
            : card.tone === "amber"
              ? "bg-amber-50 text-amber-800"
              : card.tone === "orange"
                ? "bg-orange-50 text-orange-700"
                : "bg-white text-slate-950";

        return (
          <div key={card.label} className={`rounded-2xl border border-slate-200 p-4 shadow-sm ${toneClass}`}>
            <p className="text-xs font-semibold text-slate-500">{card.label}</p>
            <p className="mt-2 text-2xl font-bold">{card.value}</p>
          </div>
        );
      })}
    </section>
  );
}

const statusOptions: Array<{ value: InventoryStatusFilter; label: string }> = [
  { value: "all", label: "全部" },
  { value: "low_stock", label: "低库存" },
  { value: "expiring", label: "临期" },
  { value: "expired", label: "已过期" },
  { value: "zero_stock", label: "零库存" },
  { value: "history", label: "历史/归档" },
];

export function InventoryFilters({
  filters,
  categories,
  resultCount,
}: {
  filters: InventoryListFilters;
  categories: Array<{ id: string; name: string; icon: string | null; active?: boolean }>;
  resultCount: number;
}) {
  const hasFilters = Boolean(filters.q || filters.category || filters.status !== "all");

  return (
    <form
      action="/app/inventory"
      className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1.5 sm:col-span-2">
          <span className="text-xs font-semibold text-slate-500">搜索</span>
          <span className="relative min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              name="q"
              defaultValue={filters.q}
              placeholder="名称、品牌、规格、分类、条码"
              className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm font-medium text-slate-950 outline-none focus:border-slate-400 focus:bg-white"
            />
          </span>
        </label>

        <label className="grid min-w-0 gap-1.5">
          <span className="text-xs font-semibold text-slate-500">分类</span>
          <select
            name="category"
            defaultValue={filters.category}
            className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-950 outline-none focus:border-slate-400 focus:bg-white"
          >
            <option value="">全部分类</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.icon ? `${category.icon} ` : ""}
                {category.name}
                {category.active === false ? "（归档）" : ""}
              </option>
            ))}
          </select>
        </label>

        <label className="grid min-w-0 gap-1.5">
          <span className="text-xs font-semibold text-slate-500">状态</span>
          <select
            name="status"
            defaultValue={filters.status}
            className="min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-950 outline-none focus:border-slate-400 focus:bg-white"
          >
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2 sm:col-span-2 sm:flex sm:justify-end sm:self-end">
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white sm:min-w-32"
          >
            <SlidersHorizontal className="size-4" />
            筛选
          </button>
          {hasFilters ? (
            <Link
              href="/app/inventory"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 sm:hidden"
            >
              清除
            </Link>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 text-xs font-semibold text-slate-500">
        <span>{resultCount} 个结果</span>
        {hasFilters ? (
          <Link href="/app/inventory" className="hidden text-slate-700 underline underline-offset-4 sm:inline">
            清除筛选
          </Link>
        ) : null}
      </div>
    </form>
  );
}

export function InventoryItemCard({
  item,
  permissions,
  panelHref,
}: {
  item: InventoryItemCardData;
  permissions: InventoryPermissionFlags;
  panelHref?: string;
}) {
  const titleLink = (
    <span className="mt-3 block text-lg font-bold text-slate-950">{item.name}</span>
  );

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              {item.categoryIcon ? `${item.categoryIcon} ` : ""}
              {item.categoryName}
            </span>
            {!item.active ? (
              <span className="rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700">
                已归档
              </span>
            ) : null}
            <LowStockBadge reason={item.lowStockReason} />
            <ExpirationBadge
              status={item.expirationStatus}
              daysUntilExpiration={item.daysUntilExpiration}
            />
          </div>
          {panelHref ? (
            <ResponsiveDetailLink href={`/app/items/${item.id}`} panelHref={panelHref} className="block">
              {titleLink}
            </ResponsiveDetailLink>
          ) : (
            <Link href={`/app/items/${item.id}`} className="block">
              {titleLink}
            </Link>
          )}
          <p className="mt-1 text-sm text-slate-500">
            {[item.brand, item.spec].filter(Boolean).join(" · ") || "未填写品牌规格"}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-2xl font-bold text-slate-950">
            {formatQuantity(item.totalQuantity)}
          </p>
          <p className="text-xs font-medium text-slate-500">{item.defaultUnit}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
        <InfoPill icon={<MapPin className="size-4" />} label={item.defaultLocationName ?? "未设位置"} />
        <InfoPill
          icon={<CalendarClock className="size-4" />}
          label={item.soonestExpirationDate ? formatDate(item.soonestExpirationDate) : "无临期批次"}
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href={`/app/items/${item.id}`}
          className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-slate-950 px-3 text-sm font-semibold text-white"
        >
          查看
        </Link>
        {item.active && permissions.canInbound ? (
          <Link
            href={`/app/inbound?itemId=${item.id}`}
            className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700"
          >
            入库
          </Link>
        ) : null}
        {item.active && permissions.canConsume ? (
          <Link
            href={`/app/consume?itemId=${item.id}`}
            className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700"
          >
            消耗
          </Link>
        ) : null}
      </div>
    </article>
  );
}

export function LotCard({
  lot,
  permissions,
  customFields,
  compactActions = false,
}: {
  lot: InventoryLotCardData;
  permissions: InventoryPermissionFlags;
  customFields?: CustomFieldDisplayDefinition[];
  compactActions?: boolean;
}) {
  const hasQuantity = Number(lot.currentQuantity) > 0;
  const canOpenLot = permissions.canAdjust && lot.status === "active" && !lot.openedAt && hasQuantity;
  const canDiscardLot = permissions.canDiscard && lot.status === "active" && hasQuantity;

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              {lot.categoryName}
            </span>
            <ExpirationBadge status={lot.expirationStatus} daysUntilExpiration={lot.daysUntilExpiration} />
          </div>
          <Link href={`/app/items/${lot.itemId}`} className="mt-3 block text-base font-bold text-slate-950">
            {lot.itemName}
          </Link>
          <p className="mt-1 text-sm text-slate-500">
            {lot.locationName ?? "未设位置"} · 入库 {formatDate(lot.receivedDate)}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xl font-bold text-slate-950">
            {formatQuantity(lot.currentQuantity)}
          </p>
          <p className="text-xs font-medium text-slate-500">{lot.unit}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
        <InfoPill icon={<CalendarClock className="size-4" />} label={`过期 ${formatDate(lot.expirationDate, "无")}`} />
        <InfoPill icon={<PackageOpen className="size-4" />} label={lot.openedAt ? `已开封 ${formatDate(lot.openedAt)}` : "未标记开封"} />
      </div>

      {lot.lotNote ? <p className="mt-3 text-sm leading-6 text-slate-600">{lot.lotNote}</p> : null}
      <CustomFieldSummary definitions={customFields ?? []} values={lot.customFields} />

      {permissions.canAdjust || canDiscardLot ? (
        <div className={compactActions ? "mt-4 space-y-3" : "mt-4 grid gap-3"}>
          {permissions.canAdjust ? (
            <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
              {canOpenLot ? <LotOpenSheet lot={lot} /> : null}
              <LotAdjustSheet lot={lot} />
            </div>
          ) : null}
          {permissions.canConsume && hasQuantity ? (
            <Link
              href={`/app/consume?itemId=${lot.itemId}`}
              className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700"
            >
              消耗此物品
            </Link>
          ) : null}
          {canDiscardLot ? <LotDiscardSheet lot={lot} /> : null}
        </div>
      ) : null}
    </article>
  );
}

function LotOpenSheet({ lot }: { lot: InventoryLotCardData }) {
  return (
    <BottomSheet
      title="批次开封确认"
      trigger={
        <>
          <PackageOpen className="size-4" />
          标记开封
        </>
      }
    >
      <form action={openLotAction} className="grid gap-4">
        <input type="hidden" name="itemId" value={lot.itemId} />
        <input type="hidden" name="lotId" value={lot.id} />
        <p className="text-sm leading-6 text-[var(--paw-muted)]">
          确认将 {lot.itemName} 的这个批次标记为已开封，并写入一条 open 流水。
        </p>
        <div className="rounded-2xl border border-[var(--paw-border)] bg-white p-3 text-sm font-bold text-[var(--paw-ink)]">
          当前库存：{formatQuantity(lot.currentQuantity)} {lot.unit}
        </div>
        <button className="paw-button-primary inline-flex min-h-11 items-center justify-center gap-2 px-4 text-sm font-bold">
          <PackageOpen className="size-4" />
          确认开封
        </button>
      </form>
    </BottomSheet>
  );
}

function LotAdjustSheet({ lot }: { lot: InventoryLotCardData }) {
  return (
    <BottomSheet
      title="批次调整"
      trigger={
        <>
          <RotateCcw className="size-4" />
          调整
        </>
      }
    >
      <form action={adjustLotAction} className="grid gap-4">
        <input type="hidden" name="itemId" value={lot.itemId} />
        <input type="hidden" name="lotId" value={lot.id} />
        <label className="grid gap-2 text-sm font-bold text-[var(--paw-ink)]">
          调整后数量
          <input
            name="currentQuantity"
            defaultValue={lot.currentQuantity}
            inputMode="decimal"
            aria-label="调整后数量"
            className="min-h-12 rounded-xl border border-[var(--paw-border)] bg-white px-3 text-base outline-none focus:border-[var(--paw-primary-deep)]"
          />
        </label>
        <label className="grid gap-2 text-sm font-bold text-[var(--paw-ink)]">
          请填写调整原因
          <input
            name="reason"
            required
            placeholder="例如 盘点修正"
            className="min-h-12 rounded-xl border border-[var(--paw-border)] bg-white px-3 text-base outline-none focus:border-[var(--paw-primary-deep)]"
          />
        </label>
        <button className="paw-button-primary inline-flex min-h-11 items-center justify-center gap-2 px-4 text-sm font-bold">
          <RotateCcw className="size-4" />
          确认调整
        </button>
      </form>
    </BottomSheet>
  );
}

function LotDiscardSheet({ lot }: { lot: InventoryLotCardData }) {
  return (
    <BottomSheet
      title="批次丢弃确认"
      tone="danger"
      trigger={
        <>
          <Archive className="size-4" />
          丢弃
        </>
      }
    >
      <form action={discardLotAction} className="grid gap-4">
        <input type="hidden" name="itemId" value={lot.itemId} />
        <input type="hidden" name="lotId" value={lot.id} />
        <p className="text-sm leading-6 text-[var(--paw-muted)]">
          丢弃会将批次状态改为已丢弃并记录 discard 流水，不会硬删除批次。
        </p>
        <label className="grid gap-2 text-sm font-bold text-[var(--paw-ink)]">
          请填写丢弃原因
          <input
            name="reason"
            required
            placeholder="例如 过期、受潮、破损"
            className="min-h-12 rounded-xl border border-[#F3B7B1] bg-white px-3 text-base outline-none focus:border-[var(--paw-red)]"
          />
        </label>
        <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--paw-button-radius)] bg-[var(--paw-red)] px-4 text-sm font-bold text-white">
          <Archive className="size-4" />
          确认丢弃
        </button>
      </form>
    </BottomSheet>
  );
}

export function ItemDetailHero({
  item,
  permissions,
  customFields,
}: {
  item: ItemDetail;
  permissions: InventoryPermissionFlags;
  customFields?: CustomFieldDisplayDefinition[];
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
              {item.categoryIcon ? `${item.categoryIcon} ` : ""}
              {item.categoryName}
            </span>
            <LowStockBadge reason={item.lowStockReason} />
            <ExpirationBadge status={item.expirationStatus} daysUntilExpiration={item.daysUntilExpiration} />
          </div>
          <div className="mt-3 flex items-center gap-3">
            <ItemPhoto path={item.photoPath} name={item.name} />
            <div className="min-w-0">
              <h2 className="text-2xl font-bold text-slate-950">{item.name}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {[item.brand, item.spec].filter(Boolean).join(" · ") || "未填写品牌规格"}
              </p>
            </div>
          </div>
        </div>
        {permissions.canManageItems ? (
          <Link
            href={`/app/items/${item.id}/edit`}
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700"
          >
            <Pencil className="size-4" />
            管理
          </Link>
        ) : null}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <DetailMetric label="当前库存" value={formatQuantity(item.totalQuantity, item.defaultUnit)} />
        <DetailMetric label="活跃批次" value={`${item.activeLotCount} 批`} />
        <DetailMetric label="默认位置" value={item.defaultLocationName ?? "未设置"} />
        <DetailMetric label="条码" value={item.barcodeCount > 0 ? `${item.barcodeCount} 个` : "未绑定"} />
      </div>

      {item.notes ? <p className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">{item.notes}</p> : null}
      <CustomFieldSummary definitions={customFields ?? []} values={item.customFields} />
    </section>
  );
}

export function ItemDetailActions({
  item,
  permissions,
}: {
  item: ItemDetail;
  permissions: InventoryPermissionFlags;
}) {
  const showShopping = item.active && permissions.canManageShopping;
  const showManagement = permissions.canManageItems;
  if (!showShopping && !showManagement) return null;

  return (
    <section className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid gap-2 sm:grid-cols-2">
        {showShopping ? (
          <form action={addShoppingItemAction}>
            <input type="hidden" name="itemId" value={item.id} />
            <input type="hidden" name="reason" value="manual" />
            <input type="hidden" name="unit" value={item.defaultUnit} />
            <button className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-3 text-sm font-semibold text-white">
              <ShoppingCart className="size-4" />
              加入补货清单
            </button>
          </form>
        ) : null}
        {showManagement ? (
          <Link
            href={`/app/items/${item.id}/edit`}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700"
          >
            <Pencil className="size-4" />
            编辑物品
          </Link>
        ) : null}
      </div>

      {showManagement ? <BarcodeBindForm itemId={item.id} /> : null}

      {showManagement ? (
        <form action={archiveItemAction}>
          <input type="hidden" name="itemId" value={item.id} />
          <button className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-100 bg-red-50 px-3 text-sm font-semibold text-red-700">
            <Archive className="size-4" />
            归档物品
          </button>
        </form>
      ) : null}
    </section>
  );
}

export function MovementList({ movements }: { movements: InventoryMovement[] }) {
  if (movements.length === 0) {
    return <p className="rounded-2xl bg-white p-4 text-sm text-slate-500 shadow-sm">还没有库存流水。</p>;
  }

  return (
    <div className="space-y-3">
      {movements.map((movement) => {
        const lotMetadata = movementLotMetadata(movement);

        return (
          <article key={movement.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-950">{movementLabel(movement.type)}</p>
                <p className="mt-1 text-sm text-slate-500">
                  {formatDate(movement.occurredAt)}{movement.catName ? ` · ${movement.catName}` : ""}
                </p>
              </div>
              <p className="text-sm font-bold text-slate-950">
                {formatQuantity(movement.quantity, movement.unit)}
              </p>
            </div>
            {lotMetadata.length > 0 ? (
              <p className="mt-3 text-sm leading-6 text-slate-500">
                批次 · {lotMetadata.join(" · ")}
              </p>
            ) : null}
            {movement.note ? <p className="mt-3 text-sm leading-6 text-slate-600">{movement.note}</p> : null}
          </article>
        );
      })}
    </div>
  );
}

function movementLotMetadata(movement: InventoryMovement) {
  return [
    movement.lotLocationName ? `位置 ${movement.lotLocationName}` : null,
    movement.lotReceivedDate ? `入库 ${formatDate(movement.lotReceivedDate)}` : null,
    movement.lotExpirationDate ? `过期 ${formatDate(movement.lotExpirationDate)}` : null,
    movement.lotOpenedAt ? `开封 ${formatDate(movement.lotOpenedAt)}` : null,
  ].filter((entry): entry is string => Boolean(entry));
}

export function PreferenceList({ item }: { item: ItemDetail }) {
  if (item.preferences.length === 0) {
    return <p className="rounded-2xl bg-white p-4 text-sm text-slate-500 shadow-sm">还没有猫咪偏好记录。</p>;
  }

  return (
    <div className="space-y-3">
      {item.preferences.map((preference) => (
        <article key={preference.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-slate-950">{preference.catName}</p>
              <p className="mt-1 text-sm text-slate-500">
                {preferenceLabel(preference.preferenceLabel)}
                {preference.rating ? ` · ${preference.rating}/5` : ""}
              </p>
            </div>
            {preference.suspectedProblem ? (
              <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">
                疑似不适
              </span>
            ) : null}
          </div>
          {preference.notes ? <p className="mt-3 text-sm leading-6 text-slate-600">{preference.notes}</p> : null}
        </article>
      ))}
    </div>
  );
}

export function HealthEventList({ item }: { item: ItemDetail }) {
  if (item.healthEvents.length === 0) {
    return <p className="rounded-2xl bg-white p-4 text-sm text-slate-500 shadow-sm">还没有关联健康事件。</p>;
  }

  return (
    <div className="space-y-3">
      {item.healthEvents.map((event) => (
        <article key={event.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-slate-950">{event.title}</p>
              <p className="mt-1 text-sm text-slate-500">
                {event.catName} · {formatDate(event.occurredAt)}
              </p>
            </div>
            <span className={healthSeverityClass(event.severity)}>
              {healthSeverityLabel(event.severity)}
            </span>
          </div>
        </article>
      ))}
    </div>
  );
}

function CustomFieldSummary({
  definitions,
  values,
}: {
  definitions: CustomFieldDisplayDefinition[];
  values: Record<string, unknown> | null | undefined;
}) {
  const entries = getCustomFieldDisplayEntries(definitions, values);
  if (entries.length === 0) return null;

  return (
    <dl className="mt-3 flex flex-wrap gap-2">
      {entries.map((entry) => (
        <div
          key={entry.key}
          className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <dt className="text-slate-500">{entry.label}</dt>
          <dd className="mt-1 break-words text-slate-950">{entry.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function InfoPill({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex min-h-10 items-center gap-2 rounded-xl bg-slate-50 px-3 text-slate-600">
      {icon}
      <span className="min-w-0 truncate">{label}</span>
    </div>
  );
}

function healthSeverityLabel(severity: "low" | "medium" | "high" | null) {
  if (severity === "high") return "严重";
  if (severity === "medium") return "需观察";
  if (severity === "low") return "轻微";
  return "未分级";
}

function healthSeverityClass(severity: "low" | "medium" | "high" | null) {
  const tone =
    severity === "high"
      ? "bg-red-100 text-red-700"
      : severity === "medium"
        ? "bg-amber-100 text-amber-800"
        : severity === "low"
          ? "bg-sky-100 text-sky-700"
          : "bg-slate-100 text-slate-600";

  return `shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`;
}

function DetailMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className="mt-1 break-words text-lg font-bold text-slate-950">{value}</p>
    </div>
  );
}

function ItemPhoto({ path, name }: { path: string | null; name: string }) {
  const src = getUploadUrl(path);
  if (!src) {
    return (
      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-xl font-bold text-slate-500">
        {name.slice(0, 1) || "P"}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={`${name} 照片`} className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
  );
}
