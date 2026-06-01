import { PackageSearch } from "lucide-react";

import { InventoryItemCard, InventorySummaryCards } from "@/components/inventory/inventory-cards";
import { MessageBanner, readRouteMessage } from "@/components/inventory/message-banner";
import { EmptyState, InventoryPageShell, PageActionLink, SectionTitle } from "@/components/inventory/page-shell";
import { addLowStockShoppingItemAction, ignoreLowStockShoppingItemAction } from "@/server/actions/shopping";
import { getLowStockPageData } from "@/server/queries/inventory";

export default async function LowStockPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ context, permissions, items, summary }, message] = await Promise.all([
    getLowStockPageData(),
    readRouteMessage(searchParams),
  ]);

  return (
    <InventoryPageShell
      context={context}
      title="低库存"
      description="显示已用完或低于阈值的物品，方便补货前快速确认。"
      backHref="/app/inventory"
      actions={
        <>
          {permissions.canInbound ? <PageActionLink href="/app/inbound">入库</PageActionLink> : null}
          <PageActionLink href="/app/inventory/expiring" variant="secondary">
            看临期
          </PageActionLink>
        </>
      }
    >
      <MessageBanner success={message.success} error={message.error} />
      <InventorySummaryCards
        cards={[
          { label: "低库存", value: summary.lowStock, tone: "orange" },
          { label: "已用完", value: summary.outOfStock, tone: "red" },
        ]}
      />

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <SectionTitle title="需要关注" description="颜色只是辅助提示，卡片上也会明确写出低库存状态。" />
          <PackageSearch className="size-5 shrink-0 text-slate-400" />
        </div>

        {items.length === 0 ? (
          <EmptyState title="没有低库存" description="当前所有物品都高于阈值，或尚未设置低库存阈值。" />
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div key={item.id} className="space-y-2">
                <InventoryItemCard item={item} permissions={permissions} />
                {permissions.canManageShopping ? (
                  <div className="grid grid-cols-2 gap-2">
                    <form action={addLowStockShoppingItemAction}>
                      <input type="hidden" name="itemId" value={item.id} />
                      <input type="hidden" name="unit" value={item.defaultUnit} />
                      <input type="hidden" name="lowStockReason" value={item.lowStockReason ?? "low_stock"} />
                      {item.lowStockThreshold ? (
                        <input type="hidden" name="desiredQuantity" value={item.lowStockThreshold} />
                      ) : null}
                      <button className="min-h-11 w-full rounded-xl bg-orange-600 px-3 text-sm font-semibold text-white">
                        加入补货清单
                      </button>
                    </form>
                    <form action={ignoreLowStockShoppingItemAction}>
                      <input type="hidden" name="itemId" value={item.id} />
                      <input type="hidden" name="lowStockReason" value={item.lowStockReason ?? "low_stock"} />
                      <button className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700">
                        暂不购买
                      </button>
                    </form>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>
    </InventoryPageShell>
  );
}
