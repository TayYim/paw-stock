import { Plus, ScanBarcode } from "lucide-react";

import { BarcodeLookup } from "@/components/inventory/barcode-lookup";
import {
  InventoryFilters,
  InventoryItemCard,
  InventorySummaryCards,
} from "@/components/inventory/inventory-cards";
import { EmptyState, InventoryPageShell, PageActionLink, SectionTitle } from "@/components/inventory/page-shell";
import { MessageBanner, readRouteMessage } from "@/components/inventory/message-banner";
import { getInventoryPageData } from "@/server/queries/inventory";

type InventoryPageSearchParams = Record<string, string | string[] | undefined>;

export default async function InventoryPage({
  searchParams,
}: {
  searchParams?: Promise<InventoryPageSearchParams>;
}) {
  const params = searchParams ? await searchParams : {};
  const routeFilters = {
    q: firstParam(params.q),
    category: firstParam(params.category),
    status: firstParam(params.status),
  };
  const [{ context, permissions, items, summary, categories, filters }, message] = await Promise.all([
    getInventoryPageData(routeFilters),
    readRouteMessage(Promise.resolve(params)),
  ]);
  const hasFilters = Boolean(filters.q || filters.category || filters.status !== "all");

  return (
    <InventoryPageShell
      context={context}
      title="库存"
      description="按物品卡片查看当前库存、低库存、临期和已过期状态。"
      actions={
        <>
          {permissions.canManageItems ? (
            <PageActionLink href="/app/items/new">
              <Plus className="mr-2 size-4" />
              新物品
            </PageActionLink>
          ) : null}
          <PageActionLink href="/app/inventory/low-stock" variant="secondary">
            低库存
          </PageActionLink>
          <PageActionLink href="/app/inventory/expiring" variant="secondary">
            临期
          </PageActionLink>
        </>
      }
    >
      <MessageBanner success={message.success} error={message.error} />

      <InventorySummaryCards
        cards={[
          { label: "物品", value: summary.totalItems },
          { label: "低库存", value: summary.lowStock, tone: "orange" },
          { label: "临期", value: summary.expiring, tone: "amber" },
          { label: "已过期", value: summary.expired, tone: "red" },
        ]}
      />

      <BarcodeLookup destination="item" />

      <InventoryFilters filters={filters} categories={categories} resultCount={items.length} />

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <SectionTitle
            title={listTitle(filters.status, hasFilters)}
            description={listDescription(filters.status, hasFilters)}
          />
          <ScanBarcode className="size-5 shrink-0 text-slate-400" />
        </div>

        {items.length === 0 ? (
          <EmptyState
            title={hasFilters ? "没有匹配物品" : "还没有物品"}
            description={emptyDescription(filters.status, hasFilters)}
            href={!hasFilters && permissions.canManageItems ? "/app/items/new" : undefined}
            actionLabel={!hasFilters && permissions.canManageItems ? "创建物品" : undefined}
          />
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <InventoryItemCard key={item.id} item={item} permissions={permissions} />
            ))}
          </div>
        )}
      </section>
    </InventoryPageShell>
  );
}

function firstParam(value: string | string[] | undefined) {
  if (Array.isArray(value)) return value[0];
  return value;
}

function listTitle(status: string, hasFilters: boolean) {
  if (status === "history") return "历史物品";
  if (hasFilters) return "筛选结果";
  return "全部物品";
}

function listDescription(status: string, hasFilters: boolean) {
  if (status === "history") return "只显示已归档物品，方便回查历史主数据。";
  if (hasFilters) return "搜索会匹配名称、品牌、规格、分类和条码。";
  return "不显示已归档物品，库存为 0 的物品仍保留。";
}

function emptyDescription(status: string, hasFilters: boolean) {
  if (status === "history") return "当前没有已归档物品。";
  if (hasFilters) return "调整搜索、分类或状态筛选后再试。";
  return "先创建物品主数据，再从入库页面增加批次。";
}
