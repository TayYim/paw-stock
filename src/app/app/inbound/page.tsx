import { BarcodeLookup } from "@/components/inventory/barcode-lookup";
import { InboundForm } from "@/components/inventory/inventory-forms";
import { MessageBanner, readRouteMessage } from "@/components/inventory/message-banner";
import { InventoryPageShell, PageActionLink, ScannerHint } from "@/components/inventory/page-shell";
import { getInboundPageData } from "@/server/queries/inventory";

export default async function InboundPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ context, permissions, items, locations, customFields, today }, message] = await Promise.all([
    getInboundPageData(),
    readRouteMessage(searchParams),
  ]);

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
          {permissions.canManageItems ? <PageActionLink href="/app/items/new">新物品</PageActionLink> : null}
        </>
      }
    >
      <MessageBanner success={message.success} error={message.error} />
      <ScannerHint />
      <BarcodeLookup destination="inbound" selectedItemId={message.selectedItemId} />
      <InboundForm
        items={items}
        locations={locations}
        selectedItemId={message.selectedItemId}
        shoppingListItemId={message.shoppingListItemId}
        today={today}
        customFields={customFields}
        permissions={permissions}
        formErrorField={message.field}
        formErrorMessage={message.error}
      />
    </InventoryPageShell>
  );
}
