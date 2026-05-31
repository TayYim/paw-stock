import { notFound } from "next/navigation";

import { MessageBanner, readRouteMessage } from "@/components/inventory/message-banner";
import { InventoryPageShell, PageActionLink } from "@/components/inventory/page-shell";
import { ItemManagementForms } from "@/components/items/item-forms";
import { getItemEditPageData } from "@/server/queries/inventory";

export default async function EditItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, message] = await Promise.all([params, readRouteMessage(searchParams)]);
  const { context, permissions, item, categories, locations, customFields } = await getItemEditPageData(id);
  if (!item) notFound();

  return (
      <InventoryPageShell
        context={context}
        title="管理物品"
        description="维护物品主数据、自定义字段、条码和归档状态。"
      backHref={`/app/items/${item.id}`}
      actions={
        <>
          <PageActionLink href={`/app/items/${item.id}`} variant="secondary">
            详情
          </PageActionLink>
          {permissions.canInbound ? <PageActionLink href={`/app/inbound?itemId=${item.id}`}>入库</PageActionLink> : null}
        </>
      }
      >
        <MessageBanner success={message.success} error={message.error} />
      <ItemManagementForms
        item={item}
        categories={categories}
        locations={locations}
        customFields={customFields}
        permissions={permissions}
      />
    </InventoryPageShell>
  );
}
