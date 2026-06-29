import { Plus, ScanBarcode } from "lucide-react";

import { BarcodeLookup } from "@/components/inventory/barcode-lookup";
import {
  InventoryFilters,
  InventoryItemCard,
  InventorySummaryCards,
} from "@/components/inventory/inventory-cards";
import { EmptyState, InventoryPageShell, PageActionLink, SectionTitle } from "@/components/inventory/page-shell";
import { MessageBanner, readRouteMessage } from "@/components/inventory/message-banner";
import { buildPanelSelectionHref } from "@/lib/master-detail-url";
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
  const selectedItemId = firstParam(params.itemId);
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

      <div className="lg:hidden">
        <InventoryListContent
          summary={summary}
          filters={filters}
          categories={categories}
          items={items}
          permissions={permissions}
          hasFilters={hasFilters}
          routeParams={params}
        />
      </div>

      <section
        data-paw-master-detail="inventory"
        className="hidden h-[calc(100dvh-9rem)] min-h-[620px] overflow-hidden rounded-[24px] border border-[var(--paw-border)] bg-white shadow-[var(--paw-card-shadow)] lg:flex"
      >
        <div
          data-paw-master="inventory"
          className="w-[408px] shrink-0 overflow-y-auto border-r border-[#F1DECB] bg-[var(--paw-canvas)] p-4"
        >
          <InventoryListContent
            summary={summary}
            filters={filters}
            categories={categories}
            items={items}
            permissions={permissions}
            hasFilters={hasFilters}
            panelMode
            routeParams={params}
          />
        </div>
        <aside data-paw-detail-panel="inventory" className="min-w-0 flex-1 overflow-y-auto bg-white p-6">
          <InventoryPanelDetail selectedItemId={selectedItemId} items={items} />
        </aside>
      </section>
    </InventoryPageShell>
  );
}

function InventoryListContent({
  summary,
  filters,
  categories,
  items,
  permissions,
  hasFilters,
  routeParams,
  panelMode = false,
}: {
  summary: Awaited<ReturnType<typeof getInventoryPageData>>["summary"];
  filters: Awaited<ReturnType<typeof getInventoryPageData>>["filters"];
  categories: Awaited<ReturnType<typeof getInventoryPageData>>["categories"];
  items: Awaited<ReturnType<typeof getInventoryPageData>>["items"];
  permissions: Awaited<ReturnType<typeof getInventoryPageData>>["permissions"];
  hasFilters: boolean;
  routeParams: InventoryPageSearchParams;
  panelMode?: boolean;
}) {
  return (
    <div className="space-y-4">
      {!panelMode ? (
        <InventorySummaryCards
          cards={[
            { label: "物品", value: summary.totalItems },
            { label: "低库存", value: summary.lowStock, tone: "orange" },
            { label: "临期", value: summary.expiring, tone: "amber" },
            { label: "已过期", value: summary.expired, tone: "red" },
          ]}
        />
      ) : null}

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
              <InventoryItemCard
                key={item.id}
                item={item}
                permissions={permissions}
                panelHref={buildPanelSelectionHref({
                  basePath: "/app/inventory",
                  selectionKey: "itemId",
                  selectionId: item.id,
                  params: routeParams,
                  preserveKeys: ["q", "category", "status"],
                  dropValues: { status: "all" },
                })}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function InventoryPanelDetail({
  selectedItemId,
  items,
}: {
  selectedItemId?: string;
  items: Awaited<ReturnType<typeof getInventoryPageData>>["items"];
}) {
  const selected = selectedItemId ? items.find((item) => item.id === selectedItemId) : undefined;

  if (!selected) {
    return (
      <div data-paw-detail-empty="inventory" className="grid h-full place-items-center text-center">
        <div className="max-w-xs">
          <p className="text-sm font-bold text-[var(--paw-faint)]">选择物品</p>
          <h2 className="paw-rounded mt-2 text-2xl font-black text-[var(--paw-ink)]">查看库存详情</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--paw-muted)]">
            从左侧库存列表选择一个物品，详情会显示在这里。
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-xs font-bold text-[var(--paw-faint)]">物品详情</p>
      <h2 className="paw-rounded text-3xl font-black text-[var(--paw-ink)]">{selected.name}</h2>
      <p className="text-sm leading-6 text-[var(--paw-muted)]">
        {[selected.brand, selected.spec].filter(Boolean).join(" · ") || "未填写品牌规格"}
      </p>
      <div className="paw-card grid grid-cols-2 gap-3 p-4">
        <div>
          <p className="text-xs font-bold text-[var(--paw-faint)]">当前库存</p>
          <p className="paw-rounded mt-1 text-2xl font-black text-[var(--paw-ink)]">{selected.totalQuantity}</p>
        </div>
        <div>
          <p className="text-xs font-bold text-[var(--paw-faint)]">默认单位</p>
          <p className="mt-2 font-bold text-[var(--paw-ink)]">{selected.defaultUnit}</p>
        </div>
      </div>
      <PageActionLink href={`/app/items/${selected.id}`} variant="secondary">
        打开完整详情
      </PageActionLink>
    </div>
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
