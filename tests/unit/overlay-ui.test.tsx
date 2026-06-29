import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { PreferenceForm } from "@/components/cats/preference-form";
import { LotCard } from "@/components/inventory/inventory-cards";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { ScanOverlay } from "@/components/ui/scan-overlay";

const permissions = {
  canManageItems: true,
  canManageShopping: true,
  canInbound: true,
  canConsume: true,
  canAdjust: true,
  canDiscard: true,
  isViewer: false,
};

const lot = {
  id: "00000000-0000-4000-8000-000000000201",
  itemId: "00000000-0000-4000-8000-000000000101",
  itemName: "鸡肉主食罐",
  categoryName: "主食罐",
  locationName: "厨房柜",
  currentQuantity: "4",
  initialQuantity: "6",
  unit: "罐",
  receivedDate: "2026-06-01",
  purchaseDate: null,
  expirationDate: "2026-07-01",
  expirationStatus: "normal" as const,
  daysUntilExpiration: 20,
  openedAt: null,
  lotNote: null,
  status: "active",
  customFields: {},
};

describe("Paw overlay and sheet UI", () => {
  it("renders scanner overlay anatomy and ESC handler hook", () => {
    const html = renderToStaticMarkup(
      <ScanOverlay open videoRef={createRef<HTMLVideoElement>()} onClose={vi.fn()} />,
    );

    expect(html).toContain('data-paw-scan-overlay="true"');
    expect(html).toContain("对准条码 / 二维码");
    expect(html).toContain("h-[240px] w-[240px]");
    expect(html).toContain("bg-[rgba(28,22,17,.92)]");
    expect(html).toContain("border-[var(--paw-primary)]");
    expect(html).toContain("data-paw-esc-dismiss");
  });

  it("renders reusable bottom sheet anatomy", () => {
    const html = renderToStaticMarkup(
      <BottomSheet title="批次调整" trigger="调整">
        <p>表单内容</p>
      </BottomSheet>,
    );

    expect(html).toContain('data-paw-bottom-sheet="true"');
    expect(html).toContain("rgba(40,28,18,.42)");
    expect(html).toContain("bg-[#FFF8F1]");
    expect(html).toContain("rounded-t-[26px]");
    expect(html).toContain('data-paw-sheet-handle="true"');
    expect(html).toContain("h-[5px] w-11");
  });

  it("renders lot open, adjust, and discard actions as bottom sheets", () => {
    const html = renderToStaticMarkup(
      <LotCard lot={lot} permissions={permissions} customFields={[]} />,
    );

    expect(html).toContain("批次开封确认");
    expect(html).toContain("批次调整");
    expect(html).toContain("批次丢弃确认");
    expect(html).toContain("不会硬删除批次");
    expect(html).toContain("请填写调整原因");
    expect(html).toContain("请填写丢弃原因");
  });

  it("renders preference entry as a Paw bottom sheet with rating and tag controls", () => {
    const html = renderToStaticMarkup(
      <PreferenceForm
        cats={[{ id: "cat-1", name: "狸花" }]}
        items={[{ id: "item-1", name: "鸡肉罐", brand: null, defaultUnit: "罐" }]}
      />,
    );

    expect(html).toContain("偏好评分/标签弹层");
    expect(html).toContain('data-paw-bottom-sheet="true"');
    expect(html).toContain("评分 1-5");
    expect(html).toContain("反应标签");
    expect(html).toContain("保存偏好");
  });
});
