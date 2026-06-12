import Decimal from "decimal.js";
import { z } from "zod";

import { parseStoredUploadPath } from "@/app/api/upload/helpers";
import { optionalFormString } from "@/lib/form-data";

export type LotActionResult = { itemId: string; error?: string };

export const decimalString = z
  .string()
  .trim()
  .refine((value) => {
    try {
      return new Decimal(value).gt(0);
    } catch {
      return false;
    }
  }, "请输入大于 0 的数量");

export const nonnegativeDecimalString = z.string().trim().superRefine((value, ctx) => {
  let decimal: Decimal;
  try {
    decimal = new Decimal(value);
  } catch {
    ctx.addIssue({ code: "custom", message: "请输入有效数量" });
    return;
  }

  if (!decimal.isFinite()) {
    ctx.addIssue({ code: "custom", message: "请输入有效数量" });
    return;
  }

  if (decimal.lt(0)) {
    ctx.addIssue({ code: "custom", message: "数量不能为负数" });
  }
});

export const uuidString = z.string().uuid("请选择有效记录");
export const optionalUuid = z.preprocess(
  (value) => (typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined),
  z.string().uuid().optional(),
);
export const sortOrderSchema = z.coerce.number().int("排序必须是整数").default(0);
export const optionalIsoDateString = (message: string) =>
  z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || isStrictIsoDate(value), message);
export const requiredIsoDateString = (requiredMessage: string, invalidMessage: string) =>
  z.string().trim().min(1, requiredMessage).refine(isStrictIsoDate, invalidMessage);

export function emptyToNull(value: string | undefined) {
  return value && value.trim().length > 0 ? value.trim() : null;
}

export function isStrictIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function inboundErrorPath(formData: FormData) {
  const params = new URLSearchParams();
  const itemId = optionalFormString(formData, "itemId");
  const shoppingListItemId = optionalFormString(formData, "shoppingListItemId");
  if (itemId) params.set("itemId", itemId);
  if (shoppingListItemId) params.set("shoppingListItemId", shoppingListItemId);
  const query = params.toString();
  return query ? `/app/inbound?${query}` : "/app/inbound";
}

export function consumeErrorPath(formData: FormData) {
  const itemId = optionalFormString(formData, "itemId");
  return itemId ? `/app/consume?itemId=${encodeURIComponent(itemId)}` : "/app/consume";
}

export function itemDetailPathFromForm(formData: FormData) {
  const itemId = optionalFormString(formData, "itemId");
  return itemId ? `/app/items/${itemId}` : "/app/inventory";
}

export function normalizeExistingPhotoPath(
  value: string | undefined,
  householdId: string,
  target: { type: "cat" | "item"; id: string },
) {
  if (!value || value.trim().length === 0) return null;
  const parsed = parseStoredUploadPath(value.trim());
  if (!parsed.ok) return null;
  if (
    parsed.householdId !== householdId ||
    parsed.target.type !== target.type ||
    parsed.target.id !== target.id
  ) {
    return null;
  }
  return parsed.storedPath;
}

export function positiveOrNull(value: string | undefined) {
  if (!value || value.trim().length === 0) return null;
  const trimmed = value.trim();
  try {
    if (new Decimal(trimmed).lt(0)) {
      throw new Error("低库存阈值不能为负数");
    }
    return trimmed;
  } catch {
    throw new Error("低库存阈值必须是有效数字");
  }
}
