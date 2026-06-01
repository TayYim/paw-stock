import Link from "next/link";
import { notFound } from "next/navigation";
import { Barcode, Layers3 } from "lucide-react";

import {
  ItemDetailHero,
  ItemDetailActions,
  LotCard,
  MovementList,
  PreferenceList,
  HealthEventList,
} from "@/components/inventory/inventory-cards";
import { MessageBanner, readRouteMessage } from "@/components/inventory/message-banner";
import { EmptyState, InventoryPageShell, PageActionLink, SectionTitle } from "@/components/inventory/page-shell";
import { getItemDetailPageData } from "@/server/queries/inventory";

export default async function ItemDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, message] = await Promise.all([params, readRouteMessage(searchParams)]);
  const { context, permissions, item, customFields } = await getItemDetailPageData(id);
  if (!item) notFound();

  return (
    <InventoryPageShell
      context={context}
      title="物品详情"
      backHref="/app/inventory"
      actions={
        <>
          {permissions.canInbound ? <PageActionLink href={`/app/inbound?itemId=${item.id}`}>入库</PageActionLink> : null}
          {permissions.canConsume ? (
            <PageActionLink href={`/app/consume?itemId=${item.id}`} variant="secondary">
              消耗
            </PageActionLink>
          ) : null}
        </>
      }
    >
      <MessageBanner success={message.success} error={message.error} />
      <ItemDetailHero item={item} permissions={permissions} customFields={customFields.item} />
      <ItemDetailActions item={item} permissions={permissions} />

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <SectionTitle title="库存批次" description="每个批次保留位置、数量、入库日和过期日。" />
          <Layers3 className="size-5 shrink-0 text-slate-400" />
        </div>
        {item.lots.length === 0 ? (
          <EmptyState
            title="暂无批次"
            description="库存归零后，物品详情和历史记录仍会保留。"
            href={permissions.canInbound ? `/app/inbound?itemId=${item.id}` : undefined}
            actionLabel={permissions.canInbound ? "添加入库" : undefined}
          />
        ) : (
          <div className="space-y-3">
            {item.lots.map((lot) => (
              <LotCard
                key={lot.id}
                lot={lot}
                permissions={permissions}
                customFields={customFields.stockLot}
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <SectionTitle title="条码" description="扫码时会用这些条码定位物品。" />
          <Barcode className="size-5 shrink-0 text-slate-400" />
        </div>
        {item.barcodes.length === 0 ? (
          <EmptyState
            title="未绑定条码"
            description="可以在管理页面手动绑定包装条码。"
            href={permissions.canManageItems ? `/app/items/${item.id}/edit` : undefined}
            actionLabel={permissions.canManageItems ? "绑定条码" : undefined}
          />
        ) : (
          <div className="grid gap-2">
            {item.barcodes.map((barcode) => (
              <div
                key={barcode.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm"
              >
                <span className="min-w-0 break-all font-semibold text-slate-950">{barcode.code}</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500">
                  {barcode.format ?? "未知格式"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <SectionTitle title="猫咪偏好" description="即使库存用完，偏好和不适反应也继续保留。" />
        <PreferenceList item={item} />
      </section>

      <section className="space-y-3">
        <SectionTitle title="相关健康事件" description="和这个物品关联的呕吐、软便、用药或就医记录。" />
        <HealthEventList item={item} />
      </section>

      <section className="space-y-3">
        <SectionTitle title="最近流水" description="入库、消耗、调整、开封和丢弃都会记录。" />
        <MovementList movements={item.movements} />
      </section>

      {permissions.canManageItems ? (
        <Link
          href={`/app/items/${item.id}/edit`}
          className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700"
        >
          管理物品
        </Link>
      ) : null}
    </InventoryPageShell>
  );
}
