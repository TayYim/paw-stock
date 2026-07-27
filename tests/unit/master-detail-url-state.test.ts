import { describe, expect, it } from "vitest";

import { buildPanelSelectionHref } from "@/lib/master-detail-url";

describe("master-detail URL state", () => {
  it("preserves inventory filters when selecting an iPad detail row", () => {
    expect(
      buildPanelSelectionHref({
        basePath: "/app/inventory",
        selectionKey: "itemId",
        selectionId: "item-1",
        params: {
          q: "鸡肉",
          category: "cat-food",
          status: "low-stock",
        },
        preserveKeys: ["q", "category", "status"],
      }),
    ).toBe("/app/inventory?q=%E9%B8%A1%E8%82%89&category=cat-food&status=low-stock&itemId=item-1");
  });

  it("preserves cat search when selecting an iPad cat detail row", () => {
    expect(
      buildPanelSelectionHref({
        basePath: "/app/cats",
        selectionKey: "catId",
        selectionId: "cat-1",
        params: { q: "狸花" },
        preserveKeys: ["q"],
      }),
    ).toBe("/app/cats?q=%E7%8B%B8%E8%8A%B1&catId=cat-1");
  });

  it("drops stale selection and empty values before writing the next selected id", () => {
    expect(
      buildPanelSelectionHref({
        basePath: "/app/inventory",
        selectionKey: "itemId",
        selectionId: "item-2",
        params: {
          q: "",
          category: undefined,
          status: "all",
          itemId: "item-1",
        },
        preserveKeys: ["q", "category", "status"],
        dropValues: { status: "all" },
      }),
    ).toBe("/app/inventory?itemId=item-2");
  });
});
