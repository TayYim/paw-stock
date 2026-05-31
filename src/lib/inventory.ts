import Decimal from "decimal.js";

export type StockLotStatus = "active" | "depleted" | "discarded";

export type ConsumableLot = {
  id: string;
  currentQuantity: string;
  unit: string;
  expirationDate: string | null;
  receivedDate: string;
  createdAt: string;
  status: StockLotStatus;
};

export type ConsumptionMovement = {
  lotId: string;
  quantity: string;
  unit: string;
};

export class InsufficientStockError extends Error {
  constructor(public readonly availableQuantity: string) {
    super(`库存不足，当前仅剩 ${availableQuantity}`);
    this.name = "InsufficientStockError";
  }
}

export function applyFefoConsumption(lots: ConsumableLot[], requestedQuantity: string) {
  const requested = toPositiveDecimal(requestedQuantity, "消耗数量必须大于 0");
  const available = lots
    .filter((lot) => lot.status === "active")
    .reduce((sum, lot) => sum.plus(lot.currentQuantity), new Decimal(0));

  if (available.lt(requested)) {
    throw new InsufficientStockError(formatDecimal(available));
  }

  let remaining = requested;
  const movements: ConsumptionMovement[] = [];
  const updated = lots.map((lot) => ({ ...lot }));
  const ordered = updated
    .filter((lot) => lot.status === "active" && new Decimal(lot.currentQuantity).gt(0))
    .sort(compareFefoLots);

  for (const lot of ordered) {
    if (remaining.lte(0)) break;

    const current = new Decimal(lot.currentQuantity);
    const consumed = Decimal.min(current, remaining);
    lot.currentQuantity = formatDecimal(current.minus(consumed));
    if (new Decimal(lot.currentQuantity).eq(0)) {
      lot.status = "depleted";
    }
    movements.push({ lotId: lot.id, quantity: formatDecimal(consumed), unit: lot.unit });
    remaining = remaining.minus(consumed);
  }

  return {
    lots: updated,
    movements,
  };
}

export function compareFefoLots(a: ConsumableLot, b: ConsumableLot) {
  if (a.expirationDate && !b.expirationDate) return -1;
  if (!a.expirationDate && b.expirationDate) return 1;
  if (a.expirationDate && b.expirationDate && a.expirationDate !== b.expirationDate) {
    return a.expirationDate.localeCompare(b.expirationDate);
  }
  if (a.receivedDate !== b.receivedDate) {
    return a.receivedDate.localeCompare(b.receivedDate);
  }
  return a.createdAt.localeCompare(b.createdAt);
}

export function formatDecimal(value: Decimal.Value) {
  return new Decimal(value).toDecimalPlaces(6).toString();
}

export function getAdjustedLotStatus(currentStatus: StockLotStatus, nextQuantity: string): StockLotStatus {
  const next = new Decimal(nextQuantity);
  if (!next.isFinite() || next.lt(0)) {
    throw new Error("调整后数量不能为负数");
  }
  if (currentStatus === "discarded" && next.gt(0)) {
    throw new Error("已丢弃批次不能重新调整为可用库存");
  }
  if (next.eq(0)) return "depleted";
  return "active";
}

function toPositiveDecimal(value: string, message: string) {
  const decimal = new Decimal(value);
  if (!decimal.isFinite() || decimal.lte(0)) {
    throw new Error(message);
  }
  return decimal;
}
