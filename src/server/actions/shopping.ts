"use server";

import { and, desc, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { db } from "@/db/client";
import { items, shoppingListItems } from "@/db/schema";
import { messageUrl, parseFormData } from "@/lib/form-data";
import { assertCan } from "@/lib/permissions";
import { requireUserContext } from "@/lib/session";

export async function addShoppingItemAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "shopping:manage");
  const values = parseFormData(
    z.object({
      itemId: z.string().uuid(),
      desiredQuantity: z.string().trim().optional(),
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
      desiredQuantity: emptyToNull(values.desiredQuantity),
      unit: emptyToNull(values.unit),
      reason: values.reason,
      note: emptyToNull(values.note),
      createdByUserId: context.user.id,
    });
  });

  revalidatePath("/app/shopping");
  redirect(messageUrl("/app/shopping", "success", "已加入补货清单"));
}

export async function addLowStockShoppingItemAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "shopping:manage");
  const values = parseFormData(
    z.object({
      itemId: z.string().uuid(),
      desiredQuantity: z.string().trim().optional(),
      unit: z.string().trim().optional(),
    }),
    formData,
  );

  await upsertShoppingIntent({
    householdId: context.household.id,
    userId: context.user.id,
    itemId: values.itemId,
    desiredQuantity: emptyToNull(values.desiredQuantity),
    unit: emptyToNull(values.unit),
    reason: "low_stock",
    status: "needed",
  });

  revalidatePath("/app/inventory/low-stock");
  revalidatePath("/app/shopping");
  redirect(messageUrl("/app/inventory/low-stock", "success", "已加入补货清单"));
}

export async function ignoreLowStockShoppingItemAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "shopping:manage");
  const values = parseFormData(
    z.object({
      itemId: z.string().uuid(),
    }),
    formData,
  );

  await upsertShoppingIntent({
    householdId: context.household.id,
    userId: context.user.id,
    itemId: values.itemId,
    desiredQuantity: null,
    unit: null,
    reason: "low_stock",
    status: "ignored",
  });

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

  await db
    .update(shoppingListItems)
    .set({ status: values.status, updatedAt: new Date() })
    .where(
      and(
        eq(shoppingListItems.id, values.shoppingListItemId),
        eq(shoppingListItems.householdId, context.household.id),
      ),
    );

  revalidatePath("/app/shopping");
  redirect(messageUrl("/app/shopping", "success", "补货状态已更新"));
}

function emptyToNull(value: string | undefined) {
  return value && value.trim().length > 0 ? value.trim() : null;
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
