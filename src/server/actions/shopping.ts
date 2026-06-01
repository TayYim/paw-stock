"use server";

import Decimal from "decimal.js";
import { and, desc, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { db } from "@/db/client";
import { items, shoppingListItems } from "@/db/schema";
import {
  FormValidationError,
  messageUrl,
  parseFormData,
  userFacingErrorMessage,
} from "@/lib/form-data";
import { assertCan } from "@/lib/permissions";
import { requireUserContext } from "@/lib/session";

const optionalDesiredQuantity = z
  .string()
  .trim()
  .optional()
  .transform((value, ctx) => {
    if (!value) return null;

    let decimal: Decimal;
    try {
      decimal = new Decimal(value);
    } catch {
      ctx.addIssue({ code: "custom", message: "补货数量必须是有效数字" });
      return z.NEVER;
    }

    if (!decimal.isFinite()) {
      ctx.addIssue({ code: "custom", message: "补货数量必须是有效数字" });
      return z.NEVER;
    }

    if (decimal.lt(0)) {
      ctx.addIssue({ code: "custom", message: "补货数量不能为负数" });
      return z.NEVER;
    }

    return decimal.toString();
  });

const lowStockReason = z.enum(["low_stock", "out_of_stock"]).default("low_stock");

export async function addShoppingItemAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "shopping:manage");
  let values: {
    itemId: string;
    desiredQuantity: string | null;
    unit?: string;
    reason: "low_stock" | "out_of_stock" | "manual" | "expiring" | "replacement";
    note?: string;
  };
  try {
    values = parseFormData(
      z.object({
        itemId: z.string().uuid("请选择有效记录"),
        desiredQuantity: optionalDesiredQuantity,
        unit: z.string().trim().optional(),
        reason: z.enum(["low_stock", "out_of_stock", "manual", "expiring", "replacement"]),
        note: z.string().trim().optional(),
      }),
      formData,
    );

    await db.transaction(async (tx) => {
      const [item] = await tx
        .select({ id: items.id })
        .from(items)
        .where(and(eq(items.id, values.itemId), eq(items.householdId, context.household.id)))
        .limit(1);
      if (!item) throw new Error("物品不存在或无权访问");

      await tx.insert(shoppingListItems).values({
        householdId: context.household.id,
        itemId: values.itemId,
        desiredQuantity: values.desiredQuantity,
        unit: emptyToNull(values.unit),
        reason: values.reason,
        note: emptyToNull(values.note),
        createdByUserId: context.user.id,
      });
    });
  } catch (error) {
    redirectShoppingError("/app/shopping", error);
  }

  revalidatePath("/app/shopping");
  redirect(messageUrl("/app/shopping", "success", "已加入补货清单"));
}

export async function addLowStockShoppingItemAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "shopping:manage");
  try {
    const values = parseFormData(
      z.object({
        itemId: z.string().uuid("请选择有效记录"),
        desiredQuantity: optionalDesiredQuantity,
        unit: z.string().trim().optional(),
        lowStockReason,
      }),
      formData,
    );

    await upsertShoppingIntent({
      householdId: context.household.id,
      userId: context.user.id,
      itemId: values.itemId,
      desiredQuantity: values.desiredQuantity,
      unit: emptyToNull(values.unit),
      reason: values.lowStockReason,
      status: "needed",
    });
  } catch (error) {
    redirectShoppingError("/app/inventory/low-stock", error);
  }

  revalidatePath("/app/inventory/low-stock");
  revalidatePath("/app/shopping");
  redirect(messageUrl("/app/inventory/low-stock", "success", "已加入补货清单"));
}

export async function ignoreLowStockShoppingItemAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "shopping:manage");
  try {
    const values = parseFormData(
      z.object({
        itemId: z.string().uuid("请选择有效记录"),
        lowStockReason,
      }),
      formData,
    );

    await upsertShoppingIntent({
      householdId: context.household.id,
      userId: context.user.id,
      itemId: values.itemId,
      desiredQuantity: null,
      unit: null,
      reason: values.lowStockReason,
      status: "ignored",
    });
  } catch (error) {
    redirectShoppingError("/app/inventory/low-stock", error);
  }

  revalidatePath("/app/inventory/low-stock");
  revalidatePath("/app/shopping");
  redirect(messageUrl("/app/inventory/low-stock", "success", "已标记暂不购买"));
}

export async function updateShoppingStatusAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "shopping:manage");
  const values = parseFormData(
    z.object({
      shoppingListItemId: z.string().uuid(),
      status: z.enum(["needed", "added", "ordered", "received", "ignored"]),
    }),
    formData,
  );

  const [updated] = await db
    .update(shoppingListItems)
    .set({ status: values.status, updatedAt: new Date() })
    .where(
      and(
        eq(shoppingListItems.id, values.shoppingListItemId),
        eq(shoppingListItems.householdId, context.household.id),
      ),
    )
    .returning({ id: shoppingListItems.id });

  if (!updated) throw new Error("补货项不存在或无权访问");

  revalidatePath("/app/shopping");
  redirect(messageUrl("/app/shopping", "success", "补货状态已更新"));
}

function emptyToNull(value: string | undefined) {
  return value && value.trim().length > 0 ? value.trim() : null;
}

function redirectShoppingError(path: string, error: unknown): never {
  redirect(
    messageUrl(path, "error", userFacingErrorMessage(error), {
      field: error instanceof FormValidationError ? error.field : undefined,
    }),
  );
}

async function upsertShoppingIntent({
  householdId,
  userId,
  itemId,
  desiredQuantity,
  unit,
  reason,
  status,
}: {
  householdId: string;
  userId: string;
  itemId: string;
  desiredQuantity: string | null;
  unit: string | null;
  reason: "low_stock" | "out_of_stock" | "manual" | "expiring" | "replacement";
  status: "needed" | "added" | "ordered" | "received" | "ignored";
}) {
  await db.transaction(async (tx) => {
    const [item] = await tx
      .select({ id: items.id })
      .from(items)
      .where(and(eq(items.id, itemId), eq(items.householdId, householdId)))
      .limit(1);
    if (!item) throw new Error("物品不存在或无权访问");

    const [existing] = await tx
      .select({ id: shoppingListItems.id })
      .from(shoppingListItems)
      .where(
        and(
          eq(shoppingListItems.householdId, householdId),
          eq(shoppingListItems.itemId, itemId),
          inArray(shoppingListItems.status, ["needed", "added", "ordered", "ignored"]),
        ),
      )
      .orderBy(desc(shoppingListItems.updatedAt))
      .limit(1);

    if (existing) {
      await tx
        .update(shoppingListItems)
        .set({
          desiredQuantity,
          unit,
          reason,
          status,
          updatedAt: new Date(),
        })
        .where(and(eq(shoppingListItems.id, existing.id), eq(shoppingListItems.householdId, householdId)));
      return;
    }

    await tx.insert(shoppingListItems).values({
      householdId,
      itemId,
      desiredQuantity,
      unit,
      reason,
      status,
      createdByUserId: userId,
    });
  });
}
