import { describe, expect, it } from "vitest";

import { getExpirationStatus, getTodayInTimeZone } from "@/lib/expiration";
import { getLowStockStatus } from "@/lib/low-stock";

describe("expiration status", () => {
  it.each([
    [null, "none"],
    ["2026-05-30", "expired"],
    ["2026-05-31", "expiring"],
    ["2026-06-10", "expiring"],
    ["2026-07-30", "normal"],
  ] as const)("classifies %s as %s", (expirationDate, expected) => {
    expect(
      getExpirationStatus({
        expirationDate,
        today: "2026-05-31",
        warningDays: 30,
      }).status,
    ).toBe(expected);
  });

  it("uses the household warning window", () => {
    expect(
      getExpirationStatus({
        expirationDate: "2026-07-15",
        today: "2026-05-31",
        warningDays: 60,
      }).status,
    ).toBe("expiring");
  });

  it("derives today from the household timezone", () => {
    const instant = new Date("2026-05-30T16:30:00.000Z");

    expect(getTodayInTimeZone("Asia/Tokyo", instant)).toBe("2026-05-31");
    expect(getTodayInTimeZone("America/Los_Angeles", instant)).toBe("2026-05-30");
  });
});

describe("low stock status", () => {
  it.each([
    ["0", "5", true],
    ["3", "5", true],
    ["5", "5", true],
    ["6", "5", false],
    ["0", null, true],
  ] as const)("current=%s threshold=%s low=%s", (currentQuantity, threshold, expected) => {
    expect(
      getLowStockStatus({
        active: true,
        currentQuantity,
        lowStockThreshold: threshold,
      }).isLow,
    ).toBe(expected);
  });

  it("does not auto-mark inactive items as low stock", () => {
    expect(
      getLowStockStatus({
        active: false,
        currentQuantity: "0",
        lowStockThreshold: "10",
      }).isLow,
    ).toBe(false);
  });
});
