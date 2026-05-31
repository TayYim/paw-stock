import { describe, expect, it } from "vitest";

import {
  applyFefoConsumption,
  getAdjustedLotStatus,
  InsufficientStockError,
} from "@/lib/inventory";

describe("FEFO inventory consumption", () => {
  it("deducts earliest expiration lots before later and no-expiration lots", () => {
    const result = applyFefoConsumption(
      [
        lot("late", "12", "2027-04-01", "2026-05-01"),
        lot("none", "10", null, "2026-04-01"),
        lot("early", "6", "2026-12-01", "2026-04-01"),
      ],
      "8",
    );

    expect(result.movements).toEqual([
      { lotId: "early", quantity: "6", unit: "can" },
      { lotId: "late", quantity: "2", unit: "can" },
    ]);
    expect(result.lots).toMatchObject([
      { id: "late", currentQuantity: "10", status: "active" },
      { id: "none", currentQuantity: "10", status: "active" },
      { id: "early", currentQuantity: "0", status: "depleted" },
    ]);
  });

  it("orders empty expiration dates last and then by received date and creation time", () => {
    const result = applyFefoConsumption(
      [
        lot("empty-old", "3", null, "2026-01-01", "2026-01-01T00:00:00.000Z"),
        lot("same-exp-new", "3", "2026-07-01", "2026-01-02", "2026-01-02T00:00:00.000Z"),
        lot("same-exp-old", "3", "2026-07-01", "2026-01-01", "2026-01-01T00:00:00.000Z"),
      ],
      "5",
    );

    expect(result.movements).toEqual([
      { lotId: "same-exp-old", quantity: "3", unit: "can" },
      { lotId: "same-exp-new", quantity: "2", unit: "can" },
    ]);
  });

  it("throws without mutating lots when requested quantity exceeds available stock", () => {
    const lots = [lot("one", "2", "2026-07-01", "2026-01-01")];

    expect(() => applyFefoConsumption(lots, "3")).toThrow(InsufficientStockError);
    expect(lots[0].currentQuantity).toBe("2");
    expect(lots[0].status).toBe("active");
  });

  it("deducts across multiple lots without producing negative quantities", () => {
    const result = applyFefoConsumption(
      [
        lot("a", "1.5", "2026-06-01", "2026-01-01"),
        lot("b", "2", "2026-07-01", "2026-01-01"),
      ],
      "2.25",
    );

    expect(result.movements).toEqual([
      { lotId: "a", quantity: "1.5", unit: "can" },
      { lotId: "b", quantity: "0.75", unit: "can" },
    ]);
    expect(result.lots.find((entry) => entry.id === "b")?.currentQuantity).toBe("1.25");
  });

  it("keeps consumption movement units tied to the deducted lot", () => {
    const result = applyFefoConsumption(
      [
        lot("bag", "1", "2026-06-01", "2026-01-01", "2026-01-01T00:00:00.000Z", "bag"),
      ],
      "0.25",
    );

    expect(result.movements).toEqual([{ lotId: "bag", quantity: "0.25", unit: "bag" }]);
  });

  it("does not revive discarded lots during quantity adjustment", () => {
    expect(getAdjustedLotStatus("active", "0")).toBe("depleted");
    expect(getAdjustedLotStatus("depleted", "2")).toBe("active");
    expect(() => getAdjustedLotStatus("discarded", "2")).toThrow("已丢弃批次不能重新调整为可用库存");
  });
});

function lot(
  id: string,
  currentQuantity: string,
  expirationDate: string | null,
  receivedDate: string,
  createdAt = "2026-01-01T00:00:00.000Z",
  unit = "can",
) {
  return {
    id,
    currentQuantity,
    unit,
    expirationDate,
    receivedDate,
    createdAt,
    status: "active" as const,
  };
}
