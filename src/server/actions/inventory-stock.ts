"use server";

import Decimal from "decimal.js";
import { and, desc, eq, gt, gte, inArray, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { db } from "@/db/client";
import { cats, items, shoppingListItems, stockLots, stockMovements, storageLocations } from "@/db/schema";
import {
  FormValidationError,
  messageUrl,
  parseFormData,
  userFacingErrorMessage,
} from "@/lib/form-data";
import { applyFefoConsumption, getAdjustedLotStatus, InsufficientStockError } from "@/lib/inventory";
import { assertCan } from "@/lib/permissions";
import { requireUserContext } from "@/lib/session";
import { parseAndValidateCustomFields } from "@/server/custom-fields";

import {
  consumeErrorPath,
  decimalString,
  emptyToNull,
  inboundErrorPath,
  itemDetailPathFromForm,
  nonnegativeDecimalString,
  optionalIsoDateString,
  optionalUuid,
  requiredIsoDateString,
  uuidString,
  type LotActionResult,
} from "./inventory-shared";

export async function inboundAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "inventory:inbound");
  let destinationItemId = "";

  try {
    const values = parseFormData(
      z.object({
        itemId: uuidString,
        quantity: decimalString,
        unit: z.string().trim().min(1, "请输入单位"),
        purchaseDate: optionalIsoDateString("请输入有效购买日期"),
        receivedDate: requiredIsoDateString("请选择入库日期", "请输入有效入库日期"),
        expirationDate: optionalIsoDateString("请输入有效过期日期"),
        locationId: optionalUuid,
        lotNote: z.string().trim().optional(),
        shoppingListItemId: optionalUuid,
        customFields: z.string().trim().optional(),
      }),
      formData,
    );
    const customFields = await parseAndValidateCustomFields(
      context.household.id,
      "stock_lot",
      formData,
    );

    const lot = await db.transaction(async (tx) => {
      const [item] = await tx
        .select({ id: items.id, defaultUnit: items.defaultUnit })
        .from(items)
        .where(and(eq(items.id, values.itemId), eq(items.householdId, context.household.id)))
        .limit(1);
      if (!item) throw new Error("物品不存在或无权访问");
      if (values.unit !== item.defaultUnit) {
        throw new Error(`入库单位必须与物品默认单位一致：${item.defaultUnit}`);
      }

      if (values.locationId) {
        const [location] = await tx
          .select({ id: storageLocations.id })
          .from(storageLocations)
          .where(
            and(
              eq(storageLocations.id, values.locationId),
              eq(storageLocations.householdId, context.household.id),
              eq(storageLocations.active, true),
            ),
          )
          .limit(1);
        if (!location) throw new Error("存放位置不存在或无权访问");
      }

      if (values.shoppingListItemId) {
        const [shoppingItem] = await tx
          .select({ id: shoppingListItems.id })
          .from(shoppingListItems)
          .where(
            and(
              eq(shoppingListItems.id, values.shoppingListItemId),
              eq(shoppingListItems.householdId, context.household.id),
              eq(shoppingListItems.itemId, values.itemId),
              inArray(shoppingListItems.status, ["needed", "added", "ordered"]),
            ),
          )
          .limit(1);
        if (!shoppingItem) throw new Error("补货项不存在、物品不匹配或状态不可入库");
      }

      const [createdLot] = await tx
        .insert(stockLots)
        .values({
          householdId: context.household.id,
          itemId: values.itemId,
          locationId: values.locationId,
          initialQuantity: values.quantity,
          currentQuantity: values.quantity,
          unit: values.unit,
          purchaseDate: emptyToNull(values.purchaseDate),
          receivedDate: values.receivedDate,
          expirationDate: emptyToNull(values.expirationDate),
          lotNote: emptyToNull(values.lotNote),
          customFields,
        })
        .returning();

      await tx.insert(stockMovements).values({
        householdId: context.household.id,
        itemId: values.itemId,
        stockLotId: createdLot.id,
        type: "inbound",
        quantity: values.quantity,
        unit: values.unit,
        actorUserId: context.user.id,
        note: emptyToNull(values.lotNote),
      });

      if (values.shoppingListItemId) {
        await tx
          .update(shoppingListItems)
          .set({ status: "received", updatedAt: new Date() })
          .where(
            and(
              eq(shoppingListItems.id, values.shoppingListItemId),
              eq(shoppingListItems.householdId, context.household.id),
            ),
          );
      }

      return createdLot;
    });
    destinationItemId = lot.itemId;
  } catch (error) {
    redirect(
      messageUrl(inboundErrorPath(formData), "error", userFacingErrorMessage(error), {
        field: error instanceof FormValidationError ? error.field : undefined,
      }),
    );
  }

  revalidatePath("/app");
  revalidatePath("/app/inventory");
  revalidatePath("/app/shopping");
  redirect(messageUrl(`/app/items/${destinationItemId}`, "success", "入库成功，库存已更新"));
}

export async function consumeAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "inventory:consume");
  let successMessage = "消耗已记录，库存已扣减";

  try {
    const values = parseFormData(
      z.object({
        itemId: uuidString,
        quantity: decimalString,
        catId: optionalUuid,
        note: z.string().trim().optional(),
      }),
      formData,
    );

    await db.transaction(async (tx) => {
      const [item] = await tx
        .select({ id: items.id, defaultUnit: items.defaultUnit })
        .from(items)
        .where(and(eq(items.id, values.itemId), eq(items.householdId, context.household.id)))
        .limit(1);
      if (!item) throw new Error("物品不存在或无权访问");

      if (values.catId) {
        const [cat] = await tx
          .select({ id: cats.id })
          .from(cats)
          .where(
            and(
              eq(cats.id, values.catId),
              eq(cats.householdId, context.household.id),
              isNull(cats.deletedAt),
            ),
          )
          .limit(1);
        if (!cat) throw new Error("猫咪不存在或无权访问");
      }

      const lots = await tx
        .select({
          id: stockLots.id,
          currentQuantity: stockLots.currentQuantity,
          unit: stockLots.unit,
          expirationDate: stockLots.expirationDate,
          receivedDate: stockLots.receivedDate,
          createdAt: stockLots.createdAt,
          status: stockLots.status,
        })
        .from(stockLots)
        .where(
          and(
            eq(stockLots.householdId, context.household.id),
            eq(stockLots.itemId, values.itemId),
            eq(stockLots.status, "active"),
            gt(stockLots.currentQuantity, "0"),
          ),
        )
        .orderBy(stockLots.expirationDate, stockLots.receivedDate, stockLots.createdAt);

      const deduction = applyFefoConsumption(
        lots.map((lot) => ({
          id: lot.id,
          currentQuantity: lot.currentQuantity,
          unit: lot.unit,
          expirationDate: lot.expirationDate,
          receivedDate: lot.receivedDate,
          createdAt: lot.createdAt.toISOString(),
          status: lot.status,
        })),
        values.quantity,
      );
      successMessage = consumeSuccessMessage(deduction.movements);

      for (const movement of deduction.movements) {
        const [updatedLot] = await tx
          .update(stockLots)
          .set({
            currentQuantity: sql`${stockLots.currentQuantity} - ${movement.quantity}`,
            status: sql`case when ${stockLots.currentQuantity} - ${movement.quantity} = 0 then 'depleted'::lot_status else ${stockLots.status} end`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(stockLots.id, movement.lotId),
              eq(stockLots.householdId, context.household.id),
              eq(stockLots.status, "active"),
              gte(stockLots.currentQuantity, movement.quantity),
            ),
          )
          .returning();

        if (!updatedLot) {
          throw new InsufficientStockError("0");
        }

        await tx.insert(stockMovements).values({
          householdId: context.household.id,
          itemId: values.itemId,
          stockLotId: movement.lotId,
          type: "consume",
          quantity: movement.quantity,
          unit: movement.unit,
          actorUserId: context.user.id,
          catId: values.catId,
          note: emptyToNull(values.note),
        });
      }
    });
  } catch (error) {
    redirect(
      messageUrl(consumeErrorPath(formData), "error", userFacingErrorMessage(error), {
        field:
          error instanceof FormValidationError
            ? error.field
            : error instanceof InsufficientStockError
              ? "quantity"
              : undefined,
      }),
    );
  }

  revalidatePath("/app");
  revalidatePath("/app/inventory");
  redirect(messageUrl("/app/consume", "success", successMessage));
}

export async function discardLotAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "inventory:discard");
  let values: { lotId: string; reason: string };
  try {
    values = parseFormData(
      z.object({
        lotId: uuidString,
        reason: z.string().trim().min(1, "请填写丢弃原因"),
      }),
      formData,
    );
  } catch (error) {
    redirect(
      messageUrl(itemDetailPathFromForm(formData), "error", userFacingErrorMessage(error), {
        field: error instanceof FormValidationError ? error.field : undefined,
      }),
    );
  }

  const result: LotActionResult = await db.transaction(async (tx) => {
    const [lot] = await tx
      .select()
      .from(stockLots)
      .where(and(eq(stockLots.id, values.lotId), eq(stockLots.householdId, context.household.id)))
      .limit(1)
      .for("update");
    if (!lot) throw new Error("批次不存在或无权访问");
    if (lot.status !== "active" || new Decimal(lot.currentQuantity).lte(0)) {
      return {
        itemId: lot.itemId,
        error: "只有可用且有库存的批次可以丢弃",
      };
    }

    await tx
      .update(stockLots)
      .set({ currentQuantity: "0", status: "discarded", updatedAt: new Date() })
      .where(and(eq(stockLots.id, values.lotId), eq(stockLots.householdId, context.household.id)));

    await tx.insert(stockMovements).values({
      householdId: context.household.id,
      itemId: lot.itemId,
      stockLotId: lot.id,
      type: "discard",
      quantity: lot.currentQuantity,
      unit: lot.unit,
      actorUserId: context.user.id,
      note: values.reason,
      metadata: { beforeQuantity: lot.currentQuantity, reason: values.reason },
    });

    return { itemId: lot.itemId };
  });

  if (result.error) {
    redirect(messageUrl(`/app/items/${result.itemId}`, "error", result.error));
  }

  revalidatePath("/app/inventory/expiring");
  redirect(messageUrl(`/app/items/${result.itemId}`, "success", "批次已丢弃并记录流水"));
}

export async function adjustLotAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "inventory:adjust");
  let values: { lotId: string; currentQuantity: string; reason: string };
  try {
    values = parseFormData(
      z.object({
        lotId: uuidString,
        currentQuantity: nonnegativeDecimalString,
        reason: z.string().trim().min(1, "请填写调整原因"),
      }),
      formData,
    );
  } catch (error) {
    redirect(
      messageUrl(itemDetailPathFromForm(formData), "error", userFacingErrorMessage(error), {
        field: error instanceof FormValidationError ? error.field : undefined,
      }),
    );
  }

  const itemId = await db.transaction(async (tx) => {
    const [lot] = await tx
      .select()
      .from(stockLots)
      .where(and(eq(stockLots.id, values.lotId), eq(stockLots.householdId, context.household.id)))
      .limit(1)
      .for("update");
    if (!lot) throw new Error("批次不存在或无权访问");

    const before = new Decimal(lot.currentQuantity);
    const after = new Decimal(values.currentQuantity);
    const delta = before.minus(after).abs();
    if (delta.eq(0)) return lot.itemId;
    const nextStatus = getAdjustedLotStatus(lot.status, values.currentQuantity);

    await tx
      .update(stockLots)
      .set({
        currentQuantity: values.currentQuantity,
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(and(eq(stockLots.id, values.lotId), eq(stockLots.householdId, context.household.id)));

    await tx.insert(stockMovements).values({
      householdId: context.household.id,
      itemId: lot.itemId,
      stockLotId: lot.id,
      type: "adjust",
      quantity: delta.toString(),
      unit: lot.unit,
      actorUserId: context.user.id,
      note: values.reason,
      metadata: {
        beforeQuantity: lot.currentQuantity,
        afterQuantity: values.currentQuantity,
        reason: values.reason,
      },
    });

    return lot.itemId;
  });

  revalidatePath(`/app/items/${itemId}`);
  redirect(messageUrl(`/app/items/${itemId}`, "success", "批次数量已调整"));
}

export async function openLotAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "inventory:adjust");
  let values: { lotId: string };
  try {
    values = parseFormData(
      z.object({
        lotId: uuidString,
      }),
      formData,
    );
  } catch (error) {
    redirect(
      messageUrl(itemDetailPathFromForm(formData), "error", userFacingErrorMessage(error), {
        field: error instanceof FormValidationError ? error.field : undefined,
      }),
    );
  }

  const result: LotActionResult = await db.transaction(async (tx) => {
    const [lot] = await tx
      .select()
      .from(stockLots)
      .where(and(eq(stockLots.id, values.lotId), eq(stockLots.householdId, context.household.id)))
      .limit(1)
      .for("update");
    if (!lot) throw new Error("批次不存在或无权访问");
    if (lot.openedAt) return { itemId: lot.itemId, error: "批次已开封" };
    if (lot.status !== "active" || new Decimal(lot.currentQuantity).lte(0)) {
      return {
        itemId: lot.itemId,
        error: "只有可用且有库存的批次可以标记开封",
      };
    }

    await tx
      .update(stockLots)
      .set({ openedAt: sql`current_date`, updatedAt: new Date() })
      .where(and(eq(stockLots.id, values.lotId), eq(stockLots.householdId, context.household.id)));

    await tx.insert(stockMovements).values({
      householdId: context.household.id,
      itemId: lot.itemId,
      stockLotId: lot.id,
      type: "open",
      quantity: "1",
      unit: lot.unit,
      actorUserId: context.user.id,
      note: "标记开封",
    });

    return { itemId: lot.itemId };
  });

  if (result.error) {
    redirect(messageUrl(`/app/items/${result.itemId}`, "error", result.error));
  }

  revalidatePath(`/app/items/${result.itemId}`);
  redirect(messageUrl(`/app/items/${result.itemId}`, "success", "批次已标记开封"));
}

export async function latestMovementsForHousehold(limit = 10) {
  const context = await requireUserContext();
  return db
    .select()
    .from(stockMovements)
    .where(eq(stockMovements.householdId, context.household.id))
    .orderBy(desc(stockMovements.createdAt))
    .limit(limit);
}

function consumeSuccessMessage(movements: Array<{ quantity: string; unit: string }>) {
  if (movements.length === 0) return "消耗已记录，库存已扣减";

  const total = movements.reduce((sum, movement) => sum.plus(movement.quantity), new Decimal(0));
  const unit = movements[0]?.unit ?? "";
  const quantity = unit ? `${total.toString()} ${unit}` : total.toString();

  return `消耗已记录：已按 FEFO 从 ${movements.length} 个批次扣减 ${quantity}`;
}
