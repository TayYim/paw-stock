import Decimal from "decimal.js";
import { and, asc, desc, eq, gt, isNull } from "drizzle-orm";

import { db } from "@/db/client";
import {
  catItemPreferences,
  cats,
  healthEvents,
  customFieldDefinitions,
  itemBarcodes,
  itemCategories,
  items,
  stockLots,
  stockMovements,
  storageLocations,
} from "@/db/schema";
import { getExpirationStatus, getTodayInTimeZone } from "@/lib/expiration";
import { getLowStockStatus } from "@/lib/low-stock";
import { can } from "@/lib/permissions";
import { requireUserContext, type UserContext } from "@/lib/session";
import type { CustomFieldDefinition, CustomFieldType } from "@/lib/custom-fields";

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

type BaseItemRow = {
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

type LotRow = {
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

function permissionsFor(context: UserContext): InventoryPermissionFlags {
  return {
    canInbound: can(context.role, "inventory:inbound"),
    canConsume: can(context.role, "inventory:consume"),
    canAdjust: can(context.role, "inventory:adjust"),
    canDiscard: can(context.role, "inventory:discard"),
    canManageItems: can(context.role, "items:manage"),
    canManageShopping: can(context.role, "shopping:manage"),
    isViewer: context.role === "viewer",
  };
}

function readOnlyInventoryPermissions(context: UserContext): InventoryPermissionFlags {
  return {
    canInbound: false,
    canConsume: false,
    canAdjust: false,
    canDiscard: false,
    canManageItems: false,
    canManageShopping: false,
    isViewer: context.role === "viewer",
  };
}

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

export async function getInventoryLookups() {
  const context = await requireUserContext();
  const [itemRows, categoryRows, locationRows, catRows] = await Promise.all([
    db
      .select({
        id: items.id,
        name: items.name,
        defaultUnit: items.defaultUnit,
        defaultLocationId: items.defaultLocationId,
      })
      .from(items)
      .where(and(eq(items.householdId, context.household.id), isNull(items.deletedAt), eq(items.active, true)))
      .orderBy(items.name),
    db
      .select()
      .from(itemCategories)
      .where(and(eq(itemCategories.householdId, context.household.id), eq(itemCategories.active, true)))
      .orderBy(itemCategories.sortOrder, itemCategories.name),
    db
      .select()
      .from(storageLocations)
      .where(and(eq(storageLocations.householdId, context.household.id), eq(storageLocations.active, true)))
      .orderBy(storageLocations.sortOrder, storageLocations.name),
    db
      .select({ id: cats.id, name: cats.name })
      .from(cats)
      .where(and(eq(cats.householdId, context.household.id), isNull(cats.deletedAt)))
      .orderBy(cats.name),
  ]);

  return { context, items: itemRows, categories: categoryRows, locations: locationRows, cats: catRows };
}

export async function getInventoryList(searchParams?: InventoryListSearchParams) {
  const context = await requireUserContext();
  const filters = normalizeInventoryListFilters(searchParams);
  const [cards, categories] = await Promise.all([
    getInventoryCards(context, { includeInactive: filters.status === "history" }),
    db
      .select()
      .from(itemCategories)
      .where(eq(itemCategories.householdId, context.household.id))
      .orderBy(itemCategories.sortOrder, itemCategories.name),
  ]);

  return {
    context,
    categories,
    filters,
    items: filterInventoryItems(cards, filters),
  };
}

export async function getLowStockItems() {
  return getInventoryList({ status: "low_stock" });
}

export async function getExpiringLots() {
  const data = await getExpiringPageData();
  return {
    context: data.context,
    expired: data.lots.filter((lot) => lot.expirationStatus === "expired"),
    expiring: data.lots.filter((lot) => lot.expirationStatus === "expiring"),
  };
}

export async function getInventoryPageData(searchParams?: InventoryListSearchParams) {
  const data = await getInventoryList(searchParams);

  return {
    ...data,
    permissions: permissionsFor(data.context),
    summary: {
      totalItems: data.items.length,
      lowStock: data.items.filter((item) => item.lowStockReason !== null).length,
      expiring: data.items.filter((item) => item.expirationStatus === "expiring").length,
      expired: data.items.filter((item) => item.expirationStatus === "expired").length,
    },
  };
}

export async function getLowStockPageData() {
  const data = await getInventoryPageData();
  const lowStockItems = data.items.filter((item) => item.lowStockReason !== null);

  return {
    ...data,
    items: lowStockItems,
    summary: {
      lowStock: lowStockItems.length,
      outOfStock: lowStockItems.filter((item) => item.lowStockReason === "out_of_stock").length,
    },
  };
}

export async function getInboundPageData() {
  const context = await requireUserContext();
  const [itemsForForms, locationRows, customFields] = await Promise.all([
    getInventoryCards(context),
    getLocationOptionsForHousehold(context.household.id),
    getCustomFieldsForHousehold(context.household.id, "stock_lot"),
  ]);

  return {
    context,
    permissions: permissionsFor(context),
    items: itemsForForms,
    locations: locationRows,
    customFields,
    today: getTodayInTimeZone(context.household.timezone),
  };
}

export async function getConsumePageData() {
  const context = await requireUserContext();
  const [itemsForForms, catRows] = await Promise.all([
    getInventoryCards(context).then((cards) => cards.filter((item) => new Decimal(item.totalQuantity).gt(0))),
    getCatOptionsForHousehold(context.household.id),
  ]);

  return {
    context,
    permissions: permissionsFor(context),
    items: itemsForForms,
    cats: catRows,
  };
}

export async function getNewItemPageData() {
  const context = await requireUserContext();
  const [categoryRows, locationRows, customFields] = await Promise.all([
    getCategoryOptionsForHousehold(context.household.id),
    getLocationOptionsForHousehold(context.household.id),
    getCustomFieldsForHousehold(context.household.id, "item"),
  ]);

  return {
    context,
    permissions: permissionsFor(context),
    categories: categoryRows,
    locations: locationRows,
    customFields,
  };
}

export async function getExpiringPageData() {
  const context = await requireUserContext();
  const [activeLots, customFields] = await Promise.all([
    getActiveLotsForHousehold(context),
    getCustomFieldsForHousehold(context.household.id, "stock_lot"),
  ]);
  const lotCards = activeLots
    .map((lot) => toLotCard(lot, context))
    .filter((lot) => lot.expirationStatus === "expired" || lot.expirationStatus === "expiring")
    .sort((left, right) => (left.daysUntilExpiration ?? 9999) - (right.daysUntilExpiration ?? 9999));

  return {
    context,
    permissions: permissionsFor(context),
    lots: lotCards,
    customFields,
    warningDays: context.household.expirationWarningDays,
    summary: {
      expired: lotCards.filter((lot) => lot.expirationStatus === "expired").length,
      expiring: lotCards.filter((lot) => lot.expirationStatus === "expiring").length,
    },
  };
}

export async function getItemDetail(itemId: string) {
  const context = await requireUserContext();
  const detail = await loadItemDetail(context, itemId);
  if (!detail) return null;

  return {
    context,
    item: detail,
    currentQuantity: detail.totalQuantity,
    lots: detail.lots,
    movements: detail.movements,
    preferences: detail.preferences,
    healthEvents: detail.healthEvents,
    barcodes: detail.barcodes,
  };
}

export async function getItemDetailPageData(itemId: string) {
  const context = await requireUserContext();
  const [item, itemCustomFields, stockLotCustomFields] = await Promise.all([
    loadItemDetail(context, itemId),
    getCustomFieldsForHousehold(context.household.id, "item"),
    getCustomFieldsForHousehold(context.household.id, "stock_lot"),
  ]);
  return {
    context,
    permissions: item?.deletedAt ? readOnlyInventoryPermissions(context) : permissionsFor(context),
    item,
    customFields: {
      item: itemCustomFields,
      stockLot: stockLotCustomFields,
    },
  };
}

export async function getItemEditPageData(itemId: string) {
  const data = await getItemDetailPageData(itemId);
  const [categories, locations, customFields] = await Promise.all([
    getCategoryOptionsForHousehold(data.context.household.id),
    getLocationOptionsForHousehold(data.context.household.id),
    getCustomFieldsForHousehold(data.context.household.id, "item"),
  ]);

  return {
    ...data,
    categories,
    locations,
    customFields,
  };
}

async function getInventoryCards(
  context: UserContext,
  options: { includeInactive?: boolean } = {},
): Promise<InventoryItemCard[]> {
  const [baseItems, lots, barcodeRows] = await Promise.all([
    getBaseItemsForHousehold(context.household.id, options),
    getActiveLotsForHousehold(context, options),
    getBarcodesForHousehold(context.household.id),
  ]);
  const lotsByItem = groupBy(lots, (lot) => lot.itemId);
  const barcodesByItem = groupBy(barcodeRows, (barcode) => barcode.itemId);

  return baseItems.map((item) =>
    toItemCard(item, lotsByItem.get(item.id) ?? [], barcodesByItem.get(item.id) ?? [], context),
  );
}

async function loadItemDetail(context: UserContext, itemId: string): Promise<ItemDetail | null> {
  const itemRow = await getBaseItemById(context.household.id, itemId);
  if (!itemRow) return null;

  const [lotRows, movementRows, preferenceRows, barcodeRows, healthRows] = await Promise.all([
    getLotsForItem(context.household.id, itemId),
    getMovementsForItem(context.household.id, itemId),
    getPreferencesForItem(context.household.id, itemId),
    getBarcodesForItem(context.household.id, itemId),
    getHealthEventsForItem(context.household.id, itemId),
  ]);

  const card = toItemCard(itemRow, lotRows.filter((lot) => lot.status === "active" && new Decimal(lot.currentQuantity).gt(0)), barcodeRows, context);

  return {
    ...card,
    active: itemRow.active ?? true,
    deletedAt: itemRow.deletedAt ?? null,
    notes: itemRow.notes ?? null,
    customFields: itemRow.customFields ?? {},
    lots: lotRows.map((lot) => toLotCard(lot, context)),
    movements: movementRows,
    preferences: preferenceRows,
    barcodes: barcodeRows,
    healthEvents: healthRows,
  };
}

async function getBaseItemsForHousehold(
  householdId: string,
  options: { includeInactive?: boolean } = {},
) {
  return db
    .select({
      id: items.id,
      name: items.name,
      categoryId: items.categoryId,
      categoryName: itemCategories.name,
      categoryIcon: itemCategories.icon,
      brand: items.brand,
      spec: items.spec,
      photoPath: items.photoPath,
      defaultUnit: items.defaultUnit,
      defaultLocationId: items.defaultLocationId,
      defaultLocationName: storageLocations.name,
      lowStockThreshold: items.lowStockThreshold,
      trackExpiration: items.trackExpiration,
      active: items.active,
      deletedAt: items.deletedAt,
    })
    .from(items)
    .innerJoin(
      itemCategories,
      and(eq(items.categoryId, itemCategories.id), eq(itemCategories.householdId, householdId)),
    )
    .leftJoin(
      storageLocations,
      and(eq(items.defaultLocationId, storageLocations.id), eq(storageLocations.householdId, householdId)),
    )
    .where(
      and(
        eq(items.householdId, householdId),
        options.includeInactive ? undefined : eq(items.active, true),
        isNull(items.deletedAt),
      ),
    )
    .orderBy(asc(itemCategories.sortOrder), asc(itemCategories.name), asc(items.name));
}

async function getBaseItemById(householdId: string, itemId: string) {
  const [item] = await db
    .select({
      id: items.id,
      name: items.name,
      categoryId: items.categoryId,
      categoryName: itemCategories.name,
      categoryIcon: itemCategories.icon,
      brand: items.brand,
      spec: items.spec,
      photoPath: items.photoPath,
      defaultUnit: items.defaultUnit,
      defaultLocationId: items.defaultLocationId,
      defaultLocationName: storageLocations.name,
      lowStockThreshold: items.lowStockThreshold,
      trackExpiration: items.trackExpiration,
      notes: items.notes,
      active: items.active,
      deletedAt: items.deletedAt,
      customFields: items.customFields,
    })
    .from(items)
    .innerJoin(
      itemCategories,
      and(eq(items.categoryId, itemCategories.id), eq(itemCategories.householdId, householdId)),
    )
    .leftJoin(
      storageLocations,
      and(eq(items.defaultLocationId, storageLocations.id), eq(storageLocations.householdId, householdId)),
    )
    .where(and(eq(items.id, itemId), eq(items.householdId, householdId)))
    .limit(1);

  return item ?? null;
}

async function getActiveLotsForHousehold(
  context: UserContext,
  options: { includeInactive?: boolean } = {},
) {
  return db
    .select({
      id: stockLots.id,
      itemId: stockLots.itemId,
      itemName: items.name,
      categoryName: itemCategories.name,
      locationName: storageLocations.name,
      currentQuantity: stockLots.currentQuantity,
      initialQuantity: stockLots.initialQuantity,
      unit: stockLots.unit,
      receivedDate: stockLots.receivedDate,
      purchaseDate: stockLots.purchaseDate,
      expirationDate: stockLots.expirationDate,
      openedAt: stockLots.openedAt,
      lotNote: stockLots.lotNote,
      status: stockLots.status,
      trackExpiration: items.trackExpiration,
      customFields: stockLots.customFields,
    })
    .from(stockLots)
    .innerJoin(items, and(eq(stockLots.itemId, items.id), eq(items.householdId, context.household.id)))
    .innerJoin(
      itemCategories,
      and(eq(items.categoryId, itemCategories.id), eq(itemCategories.householdId, context.household.id)),
    )
    .leftJoin(
      storageLocations,
      and(eq(stockLots.locationId, storageLocations.id), eq(storageLocations.householdId, context.household.id)),
    )
    .where(
      and(
        eq(stockLots.householdId, context.household.id),
        eq(stockLots.status, "active"),
        gt(stockLots.currentQuantity, "0"),
        options.includeInactive ? undefined : eq(items.active, true),
        isNull(items.deletedAt),
      ),
    )
    .orderBy(asc(stockLots.expirationDate), asc(stockLots.receivedDate), asc(stockLots.createdAt));
}

async function getLotsForItem(householdId: string, itemId: string) {
  return db
    .select({
      id: stockLots.id,
      itemId: stockLots.itemId,
      itemName: items.name,
      categoryName: itemCategories.name,
      locationName: storageLocations.name,
      currentQuantity: stockLots.currentQuantity,
      initialQuantity: stockLots.initialQuantity,
      unit: stockLots.unit,
      receivedDate: stockLots.receivedDate,
      purchaseDate: stockLots.purchaseDate,
      expirationDate: stockLots.expirationDate,
      openedAt: stockLots.openedAt,
      lotNote: stockLots.lotNote,
      status: stockLots.status,
      trackExpiration: items.trackExpiration,
      customFields: stockLots.customFields,
    })
    .from(stockLots)
    .innerJoin(items, and(eq(stockLots.itemId, items.id), eq(items.householdId, householdId)))
    .innerJoin(itemCategories, and(eq(items.categoryId, itemCategories.id), eq(itemCategories.householdId, householdId)))
    .leftJoin(storageLocations, and(eq(stockLots.locationId, storageLocations.id), eq(storageLocations.householdId, householdId)))
    .where(and(eq(stockLots.householdId, householdId), eq(stockLots.itemId, itemId)))
    .orderBy(asc(stockLots.expirationDate), asc(stockLots.receivedDate), asc(stockLots.createdAt));
}

async function getBarcodesForHousehold(householdId: string) {
  return db
    .select({
      id: itemBarcodes.id,
      itemId: itemBarcodes.itemId,
      code: itemBarcodes.code,
      format: itemBarcodes.format,
    })
    .from(itemBarcodes)
    .where(eq(itemBarcodes.householdId, householdId))
    .orderBy(asc(itemBarcodes.createdAt));
}

async function getBarcodesForItem(householdId: string, itemId: string) {
  return db
    .select({
      id: itemBarcodes.id,
      code: itemBarcodes.code,
      format: itemBarcodes.format,
    })
    .from(itemBarcodes)
    .where(and(eq(itemBarcodes.householdId, householdId), eq(itemBarcodes.itemId, itemId)))
    .orderBy(asc(itemBarcodes.createdAt));
}

async function getMovementsForItem(householdId: string, itemId: string) {
  return db
    .select({
      id: stockMovements.id,
      type: stockMovements.type,
      quantity: stockMovements.quantity,
      unit: stockMovements.unit,
      occurredAt: stockMovements.occurredAt,
      note: stockMovements.note,
      catName: cats.name,
      lotId: stockMovements.stockLotId,
      lotReceivedDate: stockLots.receivedDate,
      lotExpirationDate: stockLots.expirationDate,
      lotOpenedAt: stockLots.openedAt,
      lotLocationName: storageLocations.name,
    })
    .from(stockMovements)
    .leftJoin(cats, and(eq(stockMovements.catId, cats.id), eq(cats.householdId, householdId)))
    .leftJoin(
      stockLots,
      and(
        eq(stockMovements.stockLotId, stockLots.id),
        eq(stockLots.householdId, householdId),
        eq(stockLots.itemId, itemId),
      ),
    )
    .leftJoin(
      storageLocations,
      and(eq(stockLots.locationId, storageLocations.id), eq(storageLocations.householdId, householdId)),
    )
    .where(and(eq(stockMovements.householdId, householdId), eq(stockMovements.itemId, itemId)))
    .orderBy(desc(stockMovements.occurredAt))
    .limit(12);
}

async function getPreferencesForItem(householdId: string, itemId: string) {
  return db
    .select({
      id: catItemPreferences.id,
      catName: cats.name,
      rating: catItemPreferences.rating,
      preferenceLabel: catItemPreferences.preferenceLabel,
      suspectedProblem: catItemPreferences.suspectedProblem,
      notes: catItemPreferences.notes,
      lastObservedAt: catItemPreferences.lastObservedAt,
    })
    .from(catItemPreferences)
    .innerJoin(cats, and(eq(catItemPreferences.catId, cats.id), eq(cats.householdId, householdId)))
    .where(and(eq(catItemPreferences.householdId, householdId), eq(catItemPreferences.itemId, itemId)))
    .orderBy(asc(cats.name));
}

async function getHealthEventsForItem(householdId: string, itemId: string) {
  return db
    .select({
      id: healthEvents.id,
      title: healthEvents.title,
      severity: healthEvents.severity,
      occurredAt: healthEvents.occurredAt,
      catName: cats.name,
    })
    .from(healthEvents)
    .innerJoin(cats, and(eq(healthEvents.catId, cats.id), eq(cats.householdId, householdId)))
    .where(
      and(
        eq(healthEvents.relatedItemId, itemId),
        eq(healthEvents.householdId, householdId),
        isNull(healthEvents.deletedAt),
      ),
    )
    .orderBy(desc(healthEvents.occurredAt));
}

async function getCustomFieldsForHousehold(
  householdId: string,
  entityType: "item" | "stock_lot",
): Promise<InventoryCustomFieldDefinition[]> {
  const rows = await db
    .select({
      key: customFieldDefinitions.key,
      label: customFieldDefinitions.label,
      fieldType: customFieldDefinitions.fieldType,
      required: customFieldDefinitions.required,
      active: customFieldDefinitions.active,
      options: customFieldDefinitions.options,
    })
    .from(customFieldDefinitions)
    .where(and(eq(customFieldDefinitions.householdId, householdId), eq(customFieldDefinitions.entityType, entityType)))
    .orderBy(asc(customFieldDefinitions.sortOrder), asc(customFieldDefinitions.label));

  return rows.map((row) => ({
    ...row,
    fieldType: row.fieldType as CustomFieldType,
    options: row.options as CustomFieldDefinition["options"],
  }));
}

async function getCategoryOptionsForHousehold(householdId: string) {
  return db
    .select({
      id: itemCategories.id,
      name: itemCategories.name,
      icon: itemCategories.icon,
    })
    .from(itemCategories)
    .where(and(eq(itemCategories.householdId, householdId), eq(itemCategories.active, true)))
    .orderBy(asc(itemCategories.sortOrder), asc(itemCategories.name));
}

async function getLocationOptionsForHousehold(householdId: string) {
  return db
    .select({
      id: storageLocations.id,
      name: storageLocations.name,
      description: storageLocations.description,
    })
    .from(storageLocations)
    .where(and(eq(storageLocations.householdId, householdId), eq(storageLocations.active, true)))
    .orderBy(asc(storageLocations.sortOrder), asc(storageLocations.name));
}

async function getCatOptionsForHousehold(householdId: string) {
  return db
    .select({
      id: cats.id,
      name: cats.name,
      currentStatus: cats.currentStatus,
    })
    .from(cats)
    .where(and(eq(cats.householdId, householdId), isNull(cats.deletedAt)))
    .orderBy(asc(cats.name));
}

function toItemCard(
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

function toLotCard(lot: LotRow, context: UserContext): InventoryLotCard {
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

function groupBy<T>(rows: T[], keyFn: (row: T) => string) {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyFn(row);
    map.set(key, [...(map.get(key) ?? []), row]);
  }
  return map;
}
