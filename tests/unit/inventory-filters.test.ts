import { describe, expect, it, vi } from "vitest";

vi.mock("@/db/client", () => ({ db: {} }));
vi.mock("@/lib/session", () => ({
  requireUserContext: vi.fn(),
}));

import {
  filterInventoryItems,
  normalizeInventoryListFilters,
  type InventoryItemCard,
} from "@/server/queries/inventory";

describe("inventory list filters", () => {
  it("searches active items by name, brand, spec, category, first barcode, and any barcode", () => {
    const items = [
      item({
        id: "food",
        name: "鸡肉主食罐",
        brand: "Ziwi",
        spec: "185g",
        categoryName: "主粮",
        firstBarcode: "FIRST-FOOD",
        barcodeCodes: ["FIRST-FOOD", "ALT-FOOD"],
      }),
      item({
        id: "toy",
        name: "替换羽毛",
        brand: "GoCat",
        spec: "refill",
        categoryName: "玩具",
        firstBarcode: "TOY-001",
        barcodeCodes: ["TOY-001"],
      }),
    ];

    expect(filterInventoryItems(items, { q: "ziwi" }).map((entry) => entry.id)).toEqual(["food"]);
    expect(filterInventoryItems(items, { q: "185g" }).map((entry) => entry.id)).toEqual(["food"]);
    expect(filterInventoryItems(items, { q: "主粮" }).map((entry) => entry.id)).toEqual(["food"]);
    expect(filterInventoryItems(items, { q: "FIRST-FOOD" }).map((entry) => entry.id)).toEqual(["food"]);
    expect(filterInventoryItems(items, { q: "ALT-FOOD" }).map((entry) => entry.id)).toEqual(["food"]);
  });

  it("defaults to active items and exposes inactive archived items only through history", () => {
    const items = [
      item({ id: "active", active: true }),
      item({ id: "archived", active: false }),
    ];

    expect(filterInventoryItems(items, {}).map((entry) => entry.id)).toEqual(["active"]);
    expect(filterInventoryItems(items, { status: "history" }).map((entry) => entry.id)).toEqual(["archived"]);
  });

  it("normalizes only supported status filters", () => {
    expect(normalizeInventoryListFilters({ status: "low_stock" })).toMatchObject({
      status: "low_stock",
    });
    expect(normalizeInventoryListFilters({ status: "low" })).toMatchObject({ status: "all" });
    expect(normalizeInventoryListFilters({ status: "zero_stock" })).toMatchObject({
      status: "zero_stock",
    });
  });
});

function item(overrides: Partial<InventoryItemCard>): InventoryItemCard {
  return {
    id: "item",
    name: "Item",
    categoryId: "category",
    categoryName: "Category",
    categoryIcon: null,
    brand: null,
    spec: null,
    photoPath: null,
    defaultUnit: "个",
    defaultLocationId: null,
    defaultLocationName: null,
    lowStockThreshold: null,
    trackExpiration: true,
    active: true,
    totalQuantity: "1",
    activeLotCount: 1,
    barcodeCount: 0,
    firstBarcode: null,
    barcodeCodes: [],
    lowStockReason: null,
    expirationStatus: "none",
    daysUntilExpiration: null,
    soonestExpirationDate: null,
    ...overrides,
  };
}
