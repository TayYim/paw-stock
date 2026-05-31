import Decimal from "decimal.js";

export function getLowStockStatus(input: {
  active: boolean;
  currentQuantity: string;
  lowStockThreshold: string | null;
}) {
  if (!input.active) {
    return { isLow: false, reason: null };
  }

  const current = new Decimal(input.currentQuantity);
  if (current.eq(0)) {
    return { isLow: true, reason: "out_of_stock" as const };
  }

  if (input.lowStockThreshold !== null && current.lte(input.lowStockThreshold)) {
    return { isLow: true, reason: "low_stock" as const };
  }

  return { isLow: false, reason: null };
}
