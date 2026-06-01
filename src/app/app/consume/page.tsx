import { BarcodeLookup } from "@/components/inventory/barcode-lookup";
import { ConsumeForm } from "@/components/inventory/inventory-forms";
import { MessageBanner, readRouteMessage } from "@/components/inventory/message-banner";
import { InventoryPageShell, PageActionLink, ScannerHint } from "@/components/inventory/page-shell";
import { getConsumePageData } from "@/server/queries/inventory";

export default async function ConsumePage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ context, permissions, items, cats }, message] = await Promise.all([
    getConsumePageData(),
    readRouteMessage(searchParams),
  ]);

  return (
    <InventoryPageShell
      context={context}
      title="消耗"
      description="喂食、开封使用、清洁用品消耗都可以在这里记录。"
      actions={
        <>
          <PageActionLink href="/app/inventory" variant="secondary">
            看库存
          </PageActionLink>
          {permissions.canInbound ? <PageActionLink href="/app/inbound">入库</PageActionLink> : null}
        </>
      }
    >
      <MessageBanner success={message.success} error={message.error} />
      <ScannerHint />
      <BarcodeLookup destination="consume" selectedItemId={message.selectedItemId} />
      <ConsumeForm
        items={items}
        cats={cats}
        selectedItemId={message.selectedItemId}
        itemQuery={message.itemQuery}
        permissions={permissions}
        formErrorField={message.field}
        formErrorMessage={message.error}
      />
    </InventoryPageShell>
  );
}
