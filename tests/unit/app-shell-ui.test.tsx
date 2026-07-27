import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/app/inventory",
}));

import { BottomNav, MAIN_NAV_ITEMS } from "@/components/layout/bottom-nav";
import { AppShell, HEADER_ACTION_ITEMS } from "@/components/layout/app-shell";
import { SIDEBAR_NAV_ITEMS } from "@/components/layout/sidebar-nav";

const context = {
  user: {
    id: "user-1",
    email: "viewer@example.test",
    name: "Viewer",
  },
  household: {
    id: "household-1",
    name: "猫屋",
    timezone: "Asia/Shanghai",
    expirationWarningDays: 30,
  },
  role: "viewer" as const,
  availableHouseholds: [
    {
      householdId: "household-1",
      householdName: "猫屋",
      role: "viewer" as const,
      timezone: "Asia/Shanghai",
      expirationWarningDays: 30,
    },
    {
      householdId: "household-2",
      householdName: "备用猫屋",
      role: "owner" as const,
      timezone: "Asia/Shanghai",
      expirationWarningDays: 30,
    },
  ],
};

const shellData = {
  unreadNotifications: 3,
  shoppingNeeded: 2,
};

describe("Paw responsive app shell", () => {
  it("renders phone header, viewer role badge, bottom tabs, and iPad sidebar", () => {
    const html = renderToStaticMarkup(
      <AppShell context={context} shellData={shellData}>
        <p>主要内容</p>
      </AppShell>,
    );

    expect(html).toContain("Paw Stock｜猫用品管家");
    expect(html).toContain("猫屋");
    expect(html).toContain("只读");
    expect(html).toContain('data-paw-shell="sidebar"');
    expect(html).toContain('data-paw-household-switcher="mobile"');
    expect(html).toContain('data-paw-household-switcher="desktop"');
    for (const label of ["首页", "库存", "入库", "消耗", "猫咪"]) {
      expect(renderToStaticMarkup(<BottomNav shellData={shellData} />)).toContain(label);
    }
    for (const label of ["首页", "库存", "入库", "消耗", "猫咪", "临期", "补货", "通知", "设置"]) {
      expect(html).toContain(label);
    }
  });

  it("exports exact Material Symbols names for shell navigation and actions", () => {
    expect(MAIN_NAV_ITEMS.map((item) => [item.label, item.icon])).toEqual([
      ["首页", "home"],
      ["库存", "inventory_2"],
      ["入库", "add_circle"],
      ["消耗", "restaurant"],
      ["猫咪", "pets"],
    ]);
    expect(MAIN_NAV_ITEMS.filter((item) => item.badge === "notifications").map((item) => item.label)).toEqual([
      "首页",
      "猫咪",
    ]);
    expect(SIDEBAR_NAV_ITEMS.map((item) => [item.label, item.icon])).toEqual([
      ["首页", "home"],
      ["库存", "inventory_2"],
      ["入库", "add_circle"],
      ["消耗", "restaurant"],
      ["猫咪", "pets"],
      ["临期", "schedule"],
      ["补货", "shopping_cart"],
      ["通知", "notifications"],
      ["设置", "settings"],
    ]);
    expect(HEADER_ACTION_ITEMS.map((item) => item.icon)).toEqual(["notifications", "settings"]);
  });

  it("uses filled Material Symbols and Paw tint for the active nav item", () => {
    const html = renderToStaticMarkup(
      <AppShell context={context} shellData={shellData}>
        <p>主要内容</p>
      </AppShell>,
    );

    expect(html).toContain("paw-nav-active");
    expect(html).toContain("&#x27;FILL&#x27; 1");
    expect(html).toContain("text-[var(--paw-primary-deep)]");
  });
});
