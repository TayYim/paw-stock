import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { InventoryItemCard } from "@/server/queries/inventory";

const mocks = vi.hoisted(() => ({
  getLowStockPageData: vi.fn(),
}));

vi.mock("@/server/queries/inventory", () => ({
  getLowStockPageData: mocks.getLowStockPageData,
}));

import LowStockPage from "@/app/app/inventory/low-stock/page";

describe("LowStockPage", () => {
  it("hides shopping-list actions from members without shopping management permission", async () => {
    mocks.getLowStockPageData.mockResolvedValue({
      context: {
        user: { id: "user-a", email: "member@example.test", name: "Member" },
        household: {
          id: "00000000-0000-4000-8000-000000000001",
          name: "猫屋",
          timezone: "Asia/Shanghai",
          expirationWarningDays: 30,
        },
        role: "member",
        availableHouseholds: [],
      },
      permissions: {
        canInbound: true,
        canConsume: true,
        canAdjust: true,
        canDiscard: false,
        canManageItems: false,
        canManageShopping: false,
        isViewer: false,
      },
      items: [lowStockItem()],
      summary: { lowStock: 1, outOfStock: 1 },
    });

    const html = renderToStaticMarkup(
      await LowStockPage({ searchParams: Promise.resolve({}) }),
    );

    expect(html).toContain("低库存物品");
    expect(html).not.toContain("加入补货清单");
    expect(html).not.toContain("暂不购买");
  });

  it("submits out-of-stock reason when adding empty active items to the shopping list", async () => {
    mocks.getLowStockPageData.mockResolvedValue({
      context: {
        user: { id: "user-a", email: "owner@example.test", name: "Owner" },
        household: {
          id: "00000000-0000-4000-8000-000000000001",
          name: "猫屋",
          timezone: "Asia/Shanghai",
          expirationWarningDays: 30,
        },
        role: "owner",
        availableHouseholds: [],
      },
      permissions: {
        canInbound: true,
        canConsume: true,
        canAdjust: true,
        canDiscard: true,
        canManageItems: true,
        canManageShopping: true,
        isViewer: false,
      },
      items: [lowStockItem()],
      summary: { lowStock: 1, outOfStock: 1 },
    });

    const html = renderToStaticMarkup(
      await LowStockPage({ searchParams: Promise.resolve({}) }),
    );

    expect(html).toContain('name="lowStockReason"');
    expect(html).toContain('value="out_of_stock"');
  });
});

function lowStockItem(): InventoryItemCard {
  return {
    id: "00000000-0000-4000-8000-000000000101",
    name: "低库存物品",
    categoryId: "00000000-0000-4000-8000-000000000201",
    categoryName: "主食罐",
    categoryIcon: null,
    brand: null,
    spec: null,
    photoPath: null,
    defaultUnit: "罐",
    defaultLocationId: null,
    defaultLocationName: null,
    lowStockThreshold: "3",
    trackExpiration: true,
    active: true,
    totalQuantity: "0",
    activeLotCount: 0,
    barcodeCount: 0,
    firstBarcode: null,
    barcodeCodes: [],
    lowStockReason: "out_of_stock",
    expirationStatus: "none",
    daysUntilExpiration: null,
    soonestExpirationDate: null,
  };
}
