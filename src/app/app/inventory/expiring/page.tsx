import { CalendarClock } from "lucide-react";

import { LotCard, InventorySummaryCards } from "@/components/inventory/inventory-cards";
import { EmptyState, InventoryPageShell, PageActionLink, SectionTitle } from "@/components/inventory/page-shell";
import { getExpiringPageData } from "@/server/queries/inventory";

export default async function ExpiringInventoryPage() {
  const { context, permissions, lots, customFields, summary, warningDays } = await getExpiringPageData();
  const expiredLots = lots.filter((lot) => lot.expirationStatus === "expired");
  const expiringLots = lots.filter((lot) => lot.expirationStatus === "expiring");

  return (
    <InventoryPageShell
      context={context}
      title="临期与已过期"
      description={`按家庭设置的 ${warningDays} 天提醒窗口显示批次，优先处理已过期。`}
      backHref="/app/inventory"
      actions={
        <>
          {permissions.canConsume ? <PageActionLink href="/app/consume">记录消耗</PageActionLink> : null}
          <PageActionLink href="/app/inventory/low-stock" variant="secondary">
            看低库存
          </PageActionLink>
        </>
      }
    >
      <InventorySummaryCards
        cards={[
          { label: "已过期", value: summary.expired, tone: "red" },
          { label: "临期", value: summary.expiring, tone: "amber" },
        ]}
      />

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <SectionTitle title="已过期" description="优先丢弃或尽快处理，已过期批次会用红色 badge 标记。" />
          <CalendarClock className="size-5 shrink-0 text-slate-400" />
        </div>

        {expiredLots.length === 0 ? (
          <EmptyState title="没有已过期批次" description="当前没有过期的活跃库存。" />
        ) : (
          <div className="space-y-3">
            {expiredLots.map((lot) => (
              <LotCard
                key={lot.id}
                lot={lot}
                permissions={permissions}
                customFields={customFields}
                compactActions
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <SectionTitle title="即将过期" description="按家庭提醒窗口分组，临期批次会用黄色 badge 标记。" />

        {expiringLots.length === 0 ? (
          <EmptyState title="没有临期批次" description="当前没有即将过期的活跃库存。" />
        ) : (
          <div className="space-y-3">
            {expiringLots.map((lot) => (
              <LotCard
                key={lot.id}
                lot={lot}
                permissions={permissions}
                customFields={customFields}
                compactActions
              />
            ))}
          </div>
        )}
      </section>
    </InventoryPageShell>
  );
}
