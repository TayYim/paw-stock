import { describe, expect, it } from "vitest";

import { toItemCard, toLotCard, type BaseItemRow, type LotRow } from "@/server/queries/inventory-models";
import type { UserContext } from "@/lib/session";

const context: UserContext = {
  user: {
    id: "user-a",
    email: "owner@example.test",
    name: "Owner",
  },
  household: {
    id: "household-a",
    name: "测试家庭",
    timezone: "Asia/Shanghai",
    expirationWarningDays: 7,
  },
  role: "owner",
  availableHouseholds: [],
};

const baseItem: BaseItemRow = {
  id: "item-a",
  name: "鸡肉主食罐",
  categoryId: "category-a",
  categoryName: "主粮",
  categoryIcon: "🥫",
  brand: "Ziwi",
  spec: "185g",
  photoPath: null,
  defaultUnit: "罐",
  defaultLocationId: "location-a",
  defaultLocationName: "储物柜",
  lowStockThreshold: "5",
  trackExpiration: true,
  active: true,
  deletedAt: null,
};

describe("inventory view models", () => {
  it("maps item rows, lots, and barcodes into a scannable item card", () => {
    const lots: LotRow[] = [
      lot({ id: "lot-a", currentQuantity: "2", expirationDate: "2099-01-01" }),
      lot({ id: "lot-b", currentQuantity: "1.5", expirationDate: "2099-02-01" }),
    ];

    const card = toItemCard(
      baseItem,
      lots,
      [{ code: "FIRST-FOOD" }, { code: "ALT-FOOD" }],
      context,
    );

    expect(card).toMatchObject({
      id: "item-a",
      name: "鸡肉主食罐",
      categoryName: "主粮",
      totalQuantity: "3.5",
      activeLotCount: 2,
      barcodeCount: 2,
      firstBarcode: "FIRST-FOOD",
      barcodeCodes: ["FIRST-FOOD", "ALT-FOOD"],
      lowStockReason: "low_stock",
      expirationStatus: "normal",
      soonestExpirationDate: "2099-01-01",
    });
  });

  it("does not surface expiration status for lots whose item does not track expiration", () => {
    const card = toLotCard(
      lot({
        trackExpiration: false,
        expirationDate: "2000-01-01",
      }),
      context,
    );

    expect(card.expirationStatus).toBe("none");
    expect(card.daysUntilExpiration).toBeNull();
  });
});

function lot(overrides: Partial<LotRow> = {}): LotRow {
  return {
    id: "lot-a",
    itemId: "item-a",
    itemName: "鸡肉主食罐",
    categoryName: "主粮",
    locationName: "储物柜",
    currentQuantity: "2",
    initialQuantity: "2",
    unit: "罐",
    receivedDate: "2026-06-01",
    purchaseDate: null,
    expirationDate: "2099-01-01",
    openedAt: null,
    lotNote: null,
    status: "active",
    trackExpiration: true,
    customFields: {},
    ...overrides,
  };
}
