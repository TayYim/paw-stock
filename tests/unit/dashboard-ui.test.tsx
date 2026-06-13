import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/queries/dashboard", () => ({
  getDashboardData: vi.fn(),
}));

import AppDashboardPage from "@/app/app/page";
import { getDashboardData } from "@/server/queries/dashboard";

const getDashboardDataMock = vi.mocked(getDashboardData);

describe("dashboard UI localization", () => {
  it("keeps the household timezone out of the home header", async () => {
    getDashboardDataMock.mockResolvedValueOnce(dashboardData());

    const html = renderToStaticMarkup(await AppDashboardPage());

    expect(html).toContain("猫屋");
    expect(html).toContain("Tay");
    expect(html).not.toContain("Asia/Shanghai");
  });

  it("renders health event severity with Chinese labels instead of enum values", async () => {
    getDashboardDataMock.mockResolvedValueOnce(
      dashboardData({
        healthEvents: [
          {
            id: "health-1",
            catId: "cat-1",
            title: "食欲下降",
            severity: "high",
            occurredAt: new Date("2026-06-01T02:30:00.000Z"),
            catName: "年糕",
          },
        ],
      }),
    );

    const html = renderToStaticMarkup(await AppDashboardPage());

    expect(html).toContain("严重");
    expect(html).not.toContain("high");
  });

  it("uses scan-friendly urgency colors for dashboard metrics and quick actions", async () => {
    getDashboardDataMock.mockResolvedValueOnce(
      dashboardData({
        lowStockCount: 2,
        shoppingNeeded: 1,
        expiringCount: 3,
        expiredCount: 1,
        unreadNotifications: 4,
      }),
    );

    const html = renderToStaticMarkup(await AppDashboardPage());

    expect(html).toContain("border-orange-200 bg-orange-50/80");
    expect(html).toContain("border-amber-200 bg-amber-50/80");
    expect(html).toContain("border-red-200 bg-red-50/80");
    expect(html).toContain("border-sky-200 bg-sky-50/80");
    expect(html).toContain("bg-orange-500 text-white");
    expect(html).toContain("bg-sky-600 text-white");
  });
});

function dashboardData(
  overrides: Partial<Awaited<ReturnType<typeof getDashboardData>>> = {},
): Awaited<ReturnType<typeof getDashboardData>> {
  return {
    context: {
      user: {
        id: "user-1",
        email: "tay@example.test",
        name: "Tay",
      },
      household: {
        id: "household-1",
        name: "猫屋",
        timezone: "Asia/Shanghai",
        expirationWarningDays: 30,
      },
      role: "owner",
      availableHouseholds: [],
    },
    cats: [],
    movements: [],
    healthEvents: [],
    unreadNotifications: 0,
    shoppingNeeded: 0,
    lowStockCount: 0,
    expiringCount: 0,
    expiredCount: 0,
    ...overrides,
  };
}
