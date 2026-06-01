import { NewItemForm } from "@/components/items/item-forms";
import { QuickCreateToggle } from "@/components/inventory/quick-create-toggle";
import type {
  InventoryCustomFieldDefinition,
  InventoryPermissionFlags,
} from "@/server/queries/inventory";

type CategoryOption = {
  id: string;
  name: string;
  icon: string | null;
};

type LocationOption = {
  id: string;
  name: string;
  description: string | null;
};

export function InboundQuickCreateItem({
  categories,
  locations,
  customFields,
  permissions,
  defaultBarcode,
  defaultOpen = false,
}: {
  categories: CategoryOption[];
  locations: LocationOption[];
  customFields: InventoryCustomFieldDefinition[];
  permissions: InventoryPermissionFlags;
  defaultBarcode?: string;
  defaultOpen?: boolean;
}) {
  if (!permissions.canManageItems) return null;

  return (
    <QuickCreateToggle defaultOpen={defaultOpen}>
      <NewItemForm
        categories={categories}
        locations={locations}
        customFields={customFields}
        permissions={permissions}
        defaultBarcode={defaultBarcode}
      />
    </QuickCreateToggle>
  );
}
