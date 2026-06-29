import { describe, expect, it } from "vitest";

import { readRouteMessage } from "@/components/inventory/message-banner";

describe("inventory route messages", () => {
  it("parses field metadata for field-nearby form errors", async () => {
    await expect(
      readRouteMessage(
        Promise.resolve({
          error: "请输入大于 0 的数量",
          field: "quantity",
          itemId: "item-1",
        }),
      ),
    ).resolves.toMatchObject({
      error: "请输入大于 0 的数量",
      field: "quantity",
      selectedItemId: "item-1",
    });
  });

  it("parses inbound mode and barcode for focused item creation", async () => {
    await expect(
      readRouteMessage(
        Promise.resolve({
          mode: "new",
          barcode: "NEW-CODE-001",
        }),
      ),
    ).resolves.toMatchObject({
      mode: "new",
      barcode: "NEW-CODE-001",
    });
  });
});
