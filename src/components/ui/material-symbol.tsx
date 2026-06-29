import { cn } from "@/components/ui/utils";

export const PAW_MATERIAL_SYMBOLS = {
  logo: "pets",
  navHome: "home",
  navInventory: "inventory_2",
  navInbound: "add_circle",
  navConsume: "restaurant",
  navCats: "pets",
  expiring: "schedule",
  shopping: "shopping_cart",
  notifications: "notifications",
  settings: "settings",
  scanner: "qr_code_scanner",
  consume: "restaurant",
  edit: "edit",
  delete: "delete",
  calendar: "calendar_month",
  location: "location_on",
  category: "category",
  favorite: "favorite",
  weight: "monitor_weight",
  vaccine: "vaccines",
  medical: "medical_services",
  event: "event_note",
  members: "group",
  invitations: "person_add",
  customFields: "tune",
  export: "download",
  error: "error",
  search: "search",
  sick: "sick",
  hydration: "water_drop",
  medication: "medication",
  hospital: "local_hospital",
  monitoring: "monitoring",
  blocked: "block",
  copy: "content_copy",
  lotOpen: "lock_open",
  back: "arrow_back",
  next: "chevron_right",
  close: "close",
  confirmed: "check_circle",
  star: "star",
  save: "save",
} as const;

export type PawMaterialSymbolName = (typeof PAW_MATERIAL_SYMBOLS)[keyof typeof PAW_MATERIAL_SYMBOLS];

export function MaterialSymbol({
  icon,
  fill = false,
  className,
}: {
  icon: PawMaterialSymbolName | string;
  fill?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("paw-ms", className)}
      style={{ fontVariationSettings: `'FILL' ${fill ? 1 : 0}, 'wght' 400, 'GRAD' 0, 'opsz' 24` }}
    >
      {icon}
    </span>
  );
}
