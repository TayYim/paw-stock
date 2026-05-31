import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MovementList } from "@/components/inventory/inventory-cards";
import type { InventoryMovement } from "@/server/queries/inventory";

describe("MovementList", () => {
  it("renders batch metadata so split movements can be traced to the source lot", () => {
    const html = renderToStaticMarkup(
      createElement(MovementList, {
        movements: [
          {
            id: "movement-a",
            type: "consume",
            quantity: "6",
            unit: "罐",
            occurredAt: new Date("2026-06-01T10:00:00.000Z"),
            note: "晚饭",
            catName: "年糕",
            lotId: "lot-early",
            lotReceivedDate: "2026-05-01",
            lotExpirationDate: "2026-07-01",
            lotLocationName: "冰箱",
            lotOpenedAt: "2026-05-20",
          } as InventoryMovement,
        ],
      }),
    );

    expect(html).toContain("批次");
    expect(html).toContain("冰箱");
    expect(html).toContain("过期 2026/07/01");
    expect(html).toContain("开封 2026/05/20");
  });
});
