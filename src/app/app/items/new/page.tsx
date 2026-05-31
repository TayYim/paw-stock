import { BarcodeLookup } from "@/components/inventory/barcode-lookup";
import { MessageBanner, readRouteMessage } from "@/components/inventory/message-banner";
import { InventoryPageShell, PageActionLink, ScannerHint } from "@/components/inventory/page-shell";
import { NewItemForm } from "@/components/items/item-forms";
import { getNewItemPageData } from "@/server/queries/inventory";

export default async function NewItemPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ context, permissions, categories, locations, customFields }, message] = await Promise.all([
    getNewItemPageData(),
    readRouteMessage(searchParams),
  ]);

  return (
    <InventoryPageShell
      context={context}
      title="新物品"
      description="先建物品主数据，再用入库页面添加具体批次和过期日。"
      backHref="/app/inventory"
      actions={
        <PageActionLink href="/app/inventory" variant="secondary">
          看库存
        </PageActionLink>
      }
    >
      <MessageBanner success={message.success} error={message.error} />
      <ScannerHint />
      <BarcodeLookup destination="item" />
      <NewItemForm
        categories={categories}
        locations={locations}
        customFields={customFields}
        permissions={permissions}
        defaultBarcode={message.barcode}
      />
    </InventoryPageShell>
  );
}
