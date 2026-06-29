import { BarcodeLookup } from "@/components/inventory/barcode-lookup";
import { InboundQuickCreateItem } from "@/components/inventory/inbound-quick-create";
import { InboundForm } from "@/components/inventory/inventory-forms";
import { MessageBanner, readRouteMessage } from "@/components/inventory/message-banner";
import { InventoryPageShell, PageActionLink } from "@/components/inventory/page-shell";
import { getInboundPageData, getNewItemPageData } from "@/server/queries/inventory";

export default async function InboundPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [
    { context, permissions, items, locations, customFields, today },
    newItemData,
    message,
  ] = await Promise.all([
    getInboundPageData(),
    getNewItemPageData(),
    readRouteMessage(searchParams),
  ]);
  const isCreatingItem = message.mode === "new";
  const selectedItemIdForLookup =
    message.selectedItemId && items.some((item) => item.id === message.selectedItemId)
      ? message.selectedItemId
      : undefined;

  return (
    <InventoryPageShell
      context={context}
      title="入库"
      description="新买到、拆箱整理、盘点发现的猫用品都从这里入库。"
      actions={
        <>
          <PageActionLink href="/app/inventory" variant="secondary">
            看库存
          </PageActionLink>
          {permissions.canManageItems ? <PageActionLink href="/app/inbound?mode=new">新物品</PageActionLink> : null}
        </>
      }
    >
      <MessageBanner success={message.success} error={message.error} />
      {isCreatingItem ? (
        <InboundQuickCreateItem
          categories={newItemData.categories}
          locations={newItemData.locations}
          customFields={newItemData.customFields}
          permissions={newItemData.permissions}
          defaultBarcode={message.barcode}
          mode="new"
        />
      ) : (
        <>
          <BarcodeLookup destination="inbound" selectedItemId={selectedItemIdForLookup} />
          <InboundForm
            items={items}
            locations={locations}
            selectedItemId={message.selectedItemId}
            shoppingListItemId={message.shoppingListItemId}
            itemQuery={message.itemQuery}
            today={today}
            customFields={customFields}
            permissions={permissions}
            formErrorField={message.field}
            formErrorMessage={message.error}
          />
          <InboundQuickCreateItem
            categories={newItemData.categories}
            locations={newItemData.locations}
            customFields={newItemData.customFields}
            permissions={newItemData.permissions}
            defaultBarcode={message.barcode}
          />
        </>
      )}
    </InventoryPageShell>
  );
}
