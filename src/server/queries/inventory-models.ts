import Decimal from "decimal.js";

import { getExpirationStatus, getTodayInTimeZone } from "@/lib/expiration";
import type { CustomFieldDefinition } from "@/lib/custom-fields";
import { getLowStockStatus } from "@/lib/low-stock";
import type { UserContext } from "@/lib/session";

export type InventoryBadgeStatus = "none" | "expired" | "expiring" | "normal";

export const INVENTORY_STATUS_FILTERS = [
  "all",
  "low_stock",
  "expiring",
  "expired",
  "zero_stock",
  "history",
] as const;

export type InventoryStatusFilter = (typeof INVENTORY_STATUS_FILTERS)[number];

export type InventoryListSearchParams = {
  q?: string | null;
  category?: string | null;
  status?: string | null;
};

export type InventoryListFilters = {
  q: string;
  category: string;
  status: InventoryStatusFilter;
};

export type InventoryCustomFieldDefinition = CustomFieldDefinition;

export type InventoryPermissionFlags = {
  canInbound: boolean;
  canConsume: boolean;
  canAdjust: boolean;
  canDiscard: boolean;
  canManageItems: boolean;
  canManageShopping: boolean;
  isViewer: boolean;
};

export type InventoryItemCard = {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string | null;
  brand: string | null;
  spec: string | null;
  photoPath: string | null;
  defaultUnit: string;
  defaultLocationId: string | null;
  defaultLocationName: string | null;
  lowStockThreshold: string | null;
  trackExpiration: boolean;
  active: boolean;
  totalQuantity: string;
  activeLotCount: number;
  barcodeCount: number;
  firstBarcode: string | null;
  barcodeCodes: string[];
  lowStockReason: "out_of_stock" | "low_stock" | null;
  expirationStatus: InventoryBadgeStatus;
  daysUntilExpiration: number | null;
  soonestExpirationDate: string | null;
};

export type InventoryLotCard = {
  id: string;
  itemId: string;
  itemName: string;
  categoryName: string;
  currentQuantity: string;
  initialQuantity: string;
  unit: string;
  receivedDate: string;
  purchaseDate: string | null;
  expirationDate: string | null;
  openedAt: string | null;
  lotNote: string | null;
  status: string;
  locationName: string | null;
  customFields: Record<string, unknown>;
  expirationStatus: InventoryBadgeStatus;
  daysUntilExpiration: number | null;
};

export type InventoryMovement = {
  id: string;
  type: string;
  quantity: string;
  unit: string;
  occurredAt: Date;
  note: string | null;
  catName: string | null;
  lotId: string | null;
  lotReceivedDate: string | null;
  lotExpirationDate: string | null;
  lotOpenedAt: string | null;
  lotLocationName: string | null;
};

export type ItemDetail = InventoryItemCard & {
  active: boolean;
  deletedAt: Date | null;
  notes: string | null;
  customFields: Record<string, unknown>;
  lots: InventoryLotCard[];
  movements: InventoryMovement[];
  preferences: Array<{
    id: string;
    catName: string;
    rating: number | null;
    preferenceLabel: string | null;
    suspectedProblem: boolean;
    notes: string | null;
    lastObservedAt: string | null;
  }>;
  barcodes: Array<{ id: string; code: string; format: string | null }>;
  healthEvents: Array<{
    id: string;
    title: string;
    severity: "low" | "medium" | "high" | null;
    occurredAt: Date;
    catName: string;
  }>;
};

export type BaseItemRow = {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string | null;
  brand: string | null;
  spec: string | null;
  photoPath: string | null;
  defaultUnit: string;
  defaultLocationId: string | null;
  defaultLocationName: string | null;
  lowStockThreshold: string | null;
  trackExpiration: boolean;
  notes?: string | null;
  active?: boolean;
  deletedAt?: Date | null;
  customFields?: Record<string, unknown>;
};

export type LotRow = {
  id: string;
  itemId: string;
  itemName: string;
  categoryName: string;
  locationName: string | null;
  currentQuantity: string;
  initialQuantity: string;
  unit: string;
  receivedDate: string;
  purchaseDate: string | null;
  expirationDate: string | null;
  openedAt: string | null;
  lotNote: string | null;
  status: string;
  trackExpiration: boolean;
  customFields: Record<string, unknown>;
};

export function normalizeInventoryListFilters(
  searchParams?: InventoryListSearchParams,
): InventoryListFilters {
  const requestedStatus = searchParams?.status?.trim();
  const status = INVENTORY_STATUS_FILTERS.includes(requestedStatus as InventoryStatusFilter)
    ? (requestedStatus as InventoryStatusFilter)
    : "all";

  return {
    q: searchParams?.q?.trim() ?? "",
    category: searchParams?.category?.trim() ?? "",
    status,
  };
}

export function filterInventoryItems(
  itemsToFilter: InventoryItemCard[],
  searchParams?: InventoryListSearchParams,
) {
  const filters = normalizeInventoryListFilters(searchParams);
  const query = filters.q.toLowerCase();

  return itemsToFilter.filter((item) => {
    if (filters.status === "history") {
      if (item.active) return false;
    } else if (!item.active) {
      return false;
    }

    if (filters.category && item.categoryId !== filters.category) return false;

    if (query && !getInventorySearchText(item).includes(query)) return false;

    if (filters.status === "low_stock") return item.lowStockReason !== null;
    if (filters.status === "expiring") return item.expirationStatus === "expiring";
    if (filters.status === "expired") return item.expirationStatus === "expired";
    if (filters.status === "zero_stock") return new Decimal(item.totalQuantity).eq(0);

    return true;
  });
}

function getInventorySearchText(item: InventoryItemCard) {
  return [
    item.name,
    item.brand,
    item.spec,
    item.categoryName,
    item.firstBarcode,
    ...item.barcodeCodes,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export function toItemCard(
  item: BaseItemRow,
  lots: LotRow[],
  barcodeRows: Array<{ code: string }>,
  context: UserContext,
): InventoryItemCard {
  const totalQuantity = lots.reduce(
    (total, lot) => total.plus(lot.currentQuantity),
    new Decimal(0),
  );
  const expiration = getUrgentExpiration(lots, context);
  const lowStock = getLowStockStatus({
    active: item.active ?? true,
    currentQuantity: totalQuantity.toString(),
    lowStockThreshold: item.lowStockThreshold,
  });

  return {
    id: item.id,
    name: item.name,
    categoryId: item.categoryId,
    categoryName: item.categoryName,
    categoryIcon: item.categoryIcon,
    brand: item.brand,
    spec: item.spec,
    photoPath: item.photoPath,
    defaultUnit: item.defaultUnit,
    defaultLocationId: item.defaultLocationId,
    defaultLocationName: item.defaultLocationName,
    lowStockThreshold: item.lowStockThreshold,
    trackExpiration: item.trackExpiration,
    active: item.active ?? true,
    totalQuantity: totalQuantity.toString(),
    activeLotCount: lots.length,
    barcodeCount: barcodeRows.length,
    firstBarcode: barcodeRows[0]?.code ?? null,
    barcodeCodes: barcodeRows.map((barcode) => barcode.code),
    lowStockReason: lowStock.reason,
    expirationStatus: expiration.status,
    daysUntilExpiration: expiration.daysUntilExpiration,
    soonestExpirationDate: expiration.date,
  };
}

export function toLotCard(lot: LotRow, context: UserContext): InventoryLotCard {
  if (!lot.trackExpiration) {
    return {
      ...lot,
      expirationStatus: "none",
      daysUntilExpiration: null,
    };
  }

  const expiration = getExpirationStatus({
    expirationDate: lot.expirationDate,
    today: getTodayInTimeZone(context.household.timezone),
    warningDays: context.household.expirationWarningDays,
  });

  return {
    ...lot,
    expirationStatus: expiration.status,
    daysUntilExpiration: expiration.daysUntilExpiration,
  };
}

function getUrgentExpiration(lots: LotRow[], context: UserContext) {
  const today = getTodayInTimeZone(context.household.timezone);
  const datedLots = lots
    .filter((lot) => lot.trackExpiration && lot.expirationDate)
    .map((lot) => ({
      expirationDate: lot.expirationDate,
      ...getExpirationStatus({
        expirationDate: lot.expirationDate,
        today,
        warningDays: context.household.expirationWarningDays,
      }),
    }))
    .sort((left, right) => (left.daysUntilExpiration ?? 9999) - (right.daysUntilExpiration ?? 9999));

  const expired = datedLots.find((lot) => lot.status === "expired");
  if (expired) {
    return {
      status: "expired" as const,
      date: expired.expirationDate,
      daysUntilExpiration: expired.daysUntilExpiration,
    };
  }

  const expiring = datedLots.find((lot) => lot.status === "expiring");
  if (expiring) {
    return {
      status: "expiring" as const,
      date: expiring.expirationDate,
      daysUntilExpiration: expiring.daysUntilExpiration,
    };
  }

  const normal = datedLots[0];
  return {
    status: normal?.status ?? ("none" as const),
    date: normal?.expirationDate ?? null,
    daysUntilExpiration: normal?.daysUntilExpiration ?? null,
  };
}

export function groupBy<T>(rows: T[], keyFn: (row: T) => string) {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyFn(row);
    map.set(key, [...(map.get(key) ?? []), row]);
  }
  return map;
}
