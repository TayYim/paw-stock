import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { InboundQuickCreateItem } from "@/components/inventory/inbound-quick-create";
import { InventoryFilters } from "@/components/inventory/inventory-cards";
import { ConsumeForm, InboundForm } from "@/components/inventory/inventory-forms";
import { NewItemForm } from "@/components/items/item-forms";

const permissions = {
  canInbound: true,
  canConsume: true,
  canAdjust: true,
  canDiscard: true,
  canManageItems: true,
  canManageShopping: true,
  isViewer: false,
};

describe("inventory form UI affordances", () => {
  it("filters consume item choices with a visible item search field", () => {
    const html = renderToStaticMarkup(
      <ConsumeForm
        items={[
          inventoryItem({
            id: "00000000-0000-4000-8000-000000000001",
            name: "鸡肉主食罐",
            brand: "喵牌",
            barcodeCodes: ["CHICKEN-001"],
          }),
          inventoryItem({
            id: "00000000-0000-4000-8000-000000000002",
            name: "豆腐猫砂",
            brand: "砂牌",
            firstBarcode: "LITTER-001",
            barcodeCodes: ["LITTER-001"],
          }),
        ]}
        cats={[]}
        itemQuery="chicken"
        permissions={permissions}
      />,
    );

    expect(html).toContain("搜索物品");
    expect(html).toContain('name="itemQuery"');
    expect(html).toContain("鸡肉主食罐");
    expect(html).not.toContain("豆腐猫砂");
  });

  it("renders an in-page quick item creation panel for inbound", () => {
    const html = renderToStaticMarkup(
      <InboundQuickCreateItem
        categories={[{ id: "00000000-0000-4000-8000-000000000101", name: "主食罐", icon: "🥫" }]}
        locations={[{ id: "00000000-0000-4000-8000-000000000201", name: "玄关柜", description: null }]}
        customFields={[]}
        permissions={permissions}
        defaultBarcode="NEW-CODE-001"
        defaultOpen
      />,
    );

    expect(html).toContain("找不到要入库的物品？");
    expect(html).toContain("新建物品并继续入库");
    expect(html).toContain("/app/inbound?mode=new");
    expect(html).not.toContain("aria-expanded");
    expect(html).not.toContain("<form");
    expect(html).not.toContain('name="redirectTo"');
  });

  it("renders a focused inbound new item mode that returns to inbound after creation", () => {
    const html = renderToStaticMarkup(
      <InboundQuickCreateItem
        categories={[{ id: "00000000-0000-4000-8000-000000000101", name: "主食罐", icon: "🥫" }]}
        locations={[{ id: "00000000-0000-4000-8000-000000000201", name: "玄关柜", description: null }]}
        customFields={[]}
        permissions={permissions}
        defaultBarcode="NEW-CODE-001"
        mode="new"
      />,
    );

    expect(html).toContain("新建物品，再继续入库");
    expect(html).toContain("NEW-CODE-001");
    expect(html).toContain("创建物品");
    expect(html).toContain('name="redirectTo"');
    expect(html).toContain('value="inbound"');
    expect(html).toContain("返回已有物品入库");
  });

  it("keeps new item creation usable for a fresh household without categories", () => {
    const html = renderToStaticMarkup(
      <NewItemForm
        categories={[]}
        locations={[]}
        customFields={[]}
        permissions={permissions}
        redirectTo="inbound"
      />,
    );

    expect(html).toContain("物品主数据");
    expect(html).toContain("默认分类");
    expect(html).toContain("创建物品");
    expect(html).not.toContain("缺少分类");
  });

  it("filters inbound item choices with a visible item search field", () => {
    const html = renderToStaticMarkup(
      <InboundForm
        items={[
          inventoryItem({
            id: "00000000-0000-4000-8000-000000000001",
            name: "鸡肉主食罐",
            brand: "喵牌",
            barcodeCodes: ["CHICKEN-001"],
          }),
          inventoryItem({
            id: "00000000-0000-4000-8000-000000000002",
            name: "豆腐猫砂",
            brand: "砂牌",
            firstBarcode: "LITTER-001",
            barcodeCodes: ["LITTER-001"],
          }),
        ]}
        locations={[]}
        selectedItemId="00000000-0000-4000-8000-000000000001"
        shoppingListItemId="00000000-0000-4000-8000-000000000901"
        today="2026-06-29"
        customFields={[]}
        permissions={permissions}
        itemQuery="chicken"
      />,
    );

    expect(html).toContain("搜索入库物品");
    expect(html).toContain('name="itemQuery"');
    expect(html).toContain('name="shoppingListItemId"');
    expect(html).toContain("鸡肉主食罐");
    expect(html).not.toContain("豆腐猫砂");
  });

  it("does not silently fallback when an inbound link points to a missing item", () => {
    const html = renderToStaticMarkup(
      <InboundForm
        items={[inventoryItem({ name: "鸡肉主食罐" })]}
        locations={[]}
        selectedItemId="00000000-0000-4000-8000-000000009999"
        shoppingListItemId="00000000-0000-4000-8000-000000000901"
        today="2026-06-29"
        customFields={[]}
        permissions={permissions}
      />,
    );

    expect(html).toContain("没有找到链接中的物品");
    expect(html).toContain("搜索入库物品");
    expect(html).not.toContain("确认入库");
    expect(html).not.toContain('name="shoppingListItemId"');
  });

  it("keeps inventory filters in a compact shell layout instead of fixed four-column controls", () => {
    const html = renderToStaticMarkup(
      <InventoryFilters
        filters={{ q: "", category: "", status: "all" }}
        categories={[{ id: "category-a", name: "主食罐", icon: null, active: true }]}
        resultCount={14}
      />,
    );

    expect(html).toContain("sm:grid-cols-2");
    expect(html).toContain("sm:col-span-2");
    expect(html).not.toContain("12rem");
  });
});

function inventoryItem(overrides: Partial<Parameters<typeof ConsumeForm>[0]["items"][number]> = {}) {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    name: "鸡肉主食罐",
    categoryId: "00000000-0000-4000-8000-000000000101",
    categoryName: "主食罐",
    categoryIcon: null,
    brand: null,
    spec: null,
    photoPath: null,
    defaultUnit: "罐",
    defaultLocationId: null,
    defaultLocationName: null,
    lowStockThreshold: "6",
    trackExpiration: true,
    active: true,
    totalQuantity: "12",
    activeLotCount: 1,
    barcodeCount: 1,
    firstBarcode: "CHICKEN-001",
    barcodeCodes: ["CHICKEN-001"],
    lowStockReason: null,
    expirationStatus: "none" as const,
    daysUntilExpiration: null,
    soonestExpirationDate: null,
    ...overrides,
  };
}
