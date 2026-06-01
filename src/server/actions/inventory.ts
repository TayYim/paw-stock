"use server";

import Decimal from "decimal.js";
import { and, desc, eq, gt, gte, inArray, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { db } from "@/db/client";
import {
  cats,
  itemBarcodes,
  itemCategories,
  items,
  shoppingListItems,
  stockLots,
  stockMovements,
  storageLocations,
} from "@/db/schema";
import { parseStoredUploadPath } from "@/app/api/upload/helpers";
import { applyFefoConsumption, getAdjustedLotStatus, InsufficientStockError } from "@/lib/inventory";
import { assertCan } from "@/lib/permissions";
import {
  FormValidationError,
  messageUrl,
  optionalFormString,
  parseFormData,
  userFacingErrorMessage,
} from "@/lib/form-data";
import { requireUserContext } from "@/lib/session";
import { parseAndValidateCustomFields } from "@/server/custom-fields";
import { hasUploadFile, saveImageUpload } from "@/server/uploads";

type LotActionResult = { itemId: string; error?: string };

const decimalString = z
  .string()
  .trim()
  .refine((value) => {
    try {
      return new Decimal(value).gt(0);
    } catch {
      return false;
    }
  }, "请输入大于 0 的数量");

const nonnegativeDecimalString = z.string().trim().superRefine((value, ctx) => {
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

const uuidString = z.string().uuid("请选择有效记录");
const optionalUuid = z.preprocess(
  (value) => (typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined),
  z.string().uuid().optional(),
);
const sortOrderSchema = z.coerce.number().int("排序必须是整数").default(0);
const optionalIsoDateString = (message: string) =>
  z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || isStrictIsoDate(value), message);
const requiredIsoDateString = (requiredMessage: string, invalidMessage: string) =>
  z.string().trim().min(1, requiredMessage).refine(isStrictIsoDate, invalidMessage);

export async function createCategoryAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "categories:manage");
  const values = parseFormData(
    z.object({
      name: z.string().trim().min(1, "请输入分类名称"),
      icon: z.string().trim().optional(),
      color: z.string().trim().optional(),
    }),
    formData,
  );

  await db.insert(itemCategories).values({
    householdId: context.household.id,
    name: values.name,
    icon: emptyToNull(values.icon),
    color: emptyToNull(values.color),
  });

  revalidateCategoryPaths();
  redirect(messageUrl("/app/settings/categories", "success", "分类已创建"));
}

export async function updateCategoryAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "categories:manage");
  const values = parseFormData(
    z.object({
      categoryId: uuidString,
      name: z.string().trim().min(1, "请输入分类名称"),
      icon: z.string().trim().optional(),
      color: z.string().trim().optional(),
      sortOrder: sortOrderSchema,
    }),
    formData,
  );

  const [updated] = await db
    .update(itemCategories)
    .set({
      name: values.name,
      icon: emptyToNull(values.icon),
      color: emptyToNull(values.color),
      sortOrder: values.sortOrder,
      updatedAt: new Date(),
    })
    .where(and(eq(itemCategories.id, values.categoryId), eq(itemCategories.householdId, context.household.id)))
    .returning({ id: itemCategories.id });

  if (!updated) throw new Error("分类不存在或无权访问");

  revalidateCategoryPaths();
  redirect(messageUrl("/app/settings/categories", "success", "分类已保存"));
}

export async function updateCategoryLifecycleAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "categories:manage");
  const values = parseFormData(
    z.object({
      categoryId: uuidString,
      intent: z.string().trim().min(1, "缺少状态操作"),
    }),
    formData,
  );
  const active = await resolveCatalogActiveState(values.intent);

  const [updated] = await db
    .update(itemCategories)
    .set({ active, updatedAt: new Date() })
    .where(and(eq(itemCategories.id, values.categoryId), eq(itemCategories.householdId, context.household.id)))
    .returning({ id: itemCategories.id });

  if (!updated) throw new Error("分类不存在或无权访问");

  revalidateCategoryPaths();
  redirect(messageUrl("/app/settings/categories", "success", categoryLifecycleMessage(values.intent)));
}

export async function createLocationAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "locations:manage");
  const values = parseFormData(
    z.object({
      name: z.string().trim().min(1, "请输入存放位置名称"),
      description: z.string().trim().optional(),
    }),
    formData,
  );

  await db.insert(storageLocations).values({
    householdId: context.household.id,
    name: values.name,
    description: emptyToNull(values.description),
  });

  revalidateLocationPaths();
  redirect(messageUrl("/app/settings/locations", "success", "存放位置已创建"));
}

export async function updateLocationAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "locations:manage");
  const values = parseFormData(
    z.object({
      locationId: uuidString,
      name: z.string().trim().min(1, "请输入存放位置名称"),
      description: z.string().trim().optional(),
      sortOrder: sortOrderSchema,
    }),
    formData,
  );

  const [updated] = await db
    .update(storageLocations)
    .set({
      name: values.name,
      description: emptyToNull(values.description),
      sortOrder: values.sortOrder,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(storageLocations.id, values.locationId),
        eq(storageLocations.householdId, context.household.id),
      ),
    )
    .returning({ id: storageLocations.id });

  if (!updated) throw new Error("存放位置不存在或无权访问");

  revalidateLocationPaths();
  redirect(messageUrl("/app/settings/locations", "success", "存放位置已保存"));
}

export async function updateLocationLifecycleAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "locations:manage");
  const values = parseFormData(
    z.object({
      locationId: uuidString,
      intent: z.string().trim().min(1, "缺少状态操作"),
    }),
    formData,
  );
  const active = await resolveCatalogActiveState(values.intent);

  const [updated] = await db
    .update(storageLocations)
    .set({ active, updatedAt: new Date() })
    .where(
      and(
        eq(storageLocations.id, values.locationId),
        eq(storageLocations.householdId, context.household.id),
      ),
    )
    .returning({ id: storageLocations.id });

  if (!updated) throw new Error("存放位置不存在或无权访问");

  revalidateLocationPaths();
  redirect(messageUrl("/app/settings/locations", "success", locationLifecycleMessage(values.intent)));
}

export async function resolveCatalogActiveState(intent: string) {
  if (intent === "activate") return true;
  if (intent === "deactivate" || intent === "archive") return false;
  throw new Error("无效的状态操作");
}

export async function createItemAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "items:manage");
  const values = parseFormData(
    z.object({
      name: z.string().trim().min(1, "请输入物品名称"),
      categoryId: uuidString,
      brand: z.string().trim().optional(),
      spec: z.string().trim().optional(),
      defaultUnit: z.string().trim().min(1, "请输入默认单位"),
      defaultLocationId: optionalUuid,
      lowStockThreshold: z.string().trim().optional(),
      trackExpiration: z.string().optional(),
      notes: z.string().trim().optional(),
      barcode: z.string().trim().optional(),
      customFields: z.string().trim().optional(),
    }),
    formData,
  );
  const customFields = await parseAndValidateCustomFields(
    context.household.id,
    "item",
    values.customFields,
  );

  const createdItem = await db.transaction(async (tx) => {
    const [category] = await tx
      .select({ id: itemCategories.id })
      .from(itemCategories)
      .where(
        and(
          eq(itemCategories.id, values.categoryId),
          eq(itemCategories.householdId, context.household.id),
        ),
      )
      .limit(1);
    if (!category) throw new Error("分类不存在或无权访问");

    if (values.defaultLocationId) {
      const [location] = await tx
        .select({ id: storageLocations.id })
        .from(storageLocations)
        .where(
          and(
            eq(storageLocations.id, values.defaultLocationId),
            eq(storageLocations.householdId, context.household.id),
          ),
        )
        .limit(1);
      if (!location) throw new Error("存放位置不存在或无权访问");
    }

    const [item] = await tx
      .insert(items)
      .values({
        householdId: context.household.id,
        name: values.name,
        categoryId: values.categoryId,
        brand: emptyToNull(values.brand),
        spec: emptyToNull(values.spec),
        defaultUnit: values.defaultUnit,
        defaultLocationId: values.defaultLocationId,
        lowStockThreshold: positiveOrNull(values.lowStockThreshold),
        trackExpiration: values.trackExpiration !== "off",
        notes: emptyToNull(values.notes),
        customFields,
      })
      .returning();

    const barcode = emptyToNull(values.barcode);
    if (barcode) {
      await tx.insert(itemBarcodes).values({
        householdId: context.household.id,
        itemId: item.id,
        code: barcode,
        format: "UNKNOWN",
      });
    }

    return item;
  });

  const uploadedPhoto = formData.get("photoFile");
  if (hasUploadFile(uploadedPhoto)) {
    const saved = await saveImageUpload({
      householdId: context.household.id,
      target: { type: "item", id: createdItem.id },
      file: uploadedPhoto,
    });
    await db
      .update(items)
      .set({ photoPath: saved.path, updatedAt: new Date() })
      .where(and(eq(items.id, createdItem.id), eq(items.householdId, context.household.id)));
  }

  revalidatePath("/app/inventory");
  redirect(messageUrl(`/app/items/${createdItem.id}`, "success", "物品已创建"));
}

export async function updateItemAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "items:manage");
  const values = parseFormData(
    z.object({
      itemId: uuidString,
      name: z.string().trim().min(1, "请输入物品名称"),
      categoryId: uuidString,
      brand: z.string().trim().optional(),
      spec: z.string().trim().optional(),
      defaultUnit: z.string().trim().min(1, "请输入默认单位"),
      defaultLocationId: optionalUuid,
      lowStockThreshold: z.string().trim().optional(),
      trackExpiration: z.string().optional(),
      notes: z.string().trim().optional(),
      photoPath: z.string().trim().optional(),
      customFields: z.string().trim().optional(),
    }),
    formData,
  );
  const updatedItem = await db.transaction(async (tx) => {
    const [item] = await tx
      .select({ id: items.id, customFields: items.customFields })
      .from(items)
      .where(
        and(
          eq(items.id, values.itemId),
          eq(items.householdId, context.household.id),
          isNull(items.deletedAt),
        ),
      )
      .limit(1);
    if (!item) throw new Error("物品不存在或无权访问");

    const customFields = await parseAndValidateCustomFields(
      context.household.id,
      "item",
      values.customFields,
      item.customFields,
    );

    const [category] = await tx
      .select({ id: itemCategories.id })
      .from(itemCategories)
      .where(
        and(
          eq(itemCategories.id, values.categoryId),
          eq(itemCategories.householdId, context.household.id),
          eq(itemCategories.active, true),
        ),
      )
      .limit(1);
    if (!category) throw new Error("分类不存在或无权访问");

    if (values.defaultLocationId) {
      const [location] = await tx
        .select({ id: storageLocations.id })
        .from(storageLocations)
        .where(
          and(
            eq(storageLocations.id, values.defaultLocationId),
            eq(storageLocations.householdId, context.household.id),
            eq(storageLocations.active, true),
          ),
        )
        .limit(1);
      if (!location) throw new Error("存放位置不存在或无权访问");
    }

    const [updated] = await tx
      .update(items)
      .set({
        name: values.name,
        categoryId: values.categoryId,
        brand: emptyToNull(values.brand),
        spec: emptyToNull(values.spec),
        defaultUnit: values.defaultUnit,
        defaultLocationId: values.defaultLocationId ?? null,
        lowStockThreshold: positiveOrNull(values.lowStockThreshold),
        trackExpiration: values.trackExpiration !== "off",
        notes: emptyToNull(values.notes),
        photoPath: normalizeExistingPhotoPath(values.photoPath, context.household.id, {
          type: "item",
          id: values.itemId,
        }),
        customFields,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(items.id, values.itemId),
          eq(items.householdId, context.household.id),
          isNull(items.deletedAt),
        ),
      )
      .returning({ id: items.id });

    if (!updated) throw new Error("物品不存在或无权访问");
    return updated;
  });

  const uploadedPhoto = formData.get("photoFile");
  if (hasUploadFile(uploadedPhoto)) {
    const saved = await saveImageUpload({
      householdId: context.household.id,
      target: { type: "item", id: updatedItem.id },
      file: uploadedPhoto,
    });
    await db
      .update(items)
      .set({ photoPath: saved.path, updatedAt: new Date() })
      .where(and(eq(items.id, updatedItem.id), eq(items.householdId, context.household.id)));
  }

  revalidatePath("/app/inventory");
  revalidatePath(`/app/items/${updatedItem.id}`);
  revalidatePath(`/app/items/${updatedItem.id}/edit`);
  redirect(messageUrl(`/app/items/${updatedItem.id}`, "success", "物品资料已更新"));
}

export async function bindBarcodeAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "items:manage");
  const values = parseFormData(
    z.object({
      itemId: uuidString,
      code: z.string().trim().min(1, "请输入条码"),
      format: z.string().trim().optional(),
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

    await tx.insert(itemBarcodes).values({
      householdId: context.household.id,
      itemId: values.itemId,
      code: values.code,
      format: values.format || "UNKNOWN",
    });
  });

  revalidatePath(`/app/items/${values.itemId}`);
  redirect(messageUrl(`/app/items/${values.itemId}`, "success", "条码已绑定"));
}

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
      values.customFields,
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

export async function archiveItemAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "items:manage");
  let values: { itemId: string };
  try {
    values = parseFormData(
      z.object({
        itemId: uuidString,
      }),
      formData,
    );
  } catch (error) {
    redirect(
      messageUrl("/app/inventory", "error", userFacingErrorMessage(error), {
        field: error instanceof FormValidationError ? error.field : undefined,
      }),
    );
  }

  await db
    .update(items)
    .set({ active: false, deletedAt: null, updatedAt: new Date() })
    .where(and(eq(items.id, values.itemId), eq(items.householdId, context.household.id)));

  revalidatePath("/app/inventory");
  redirect(messageUrl("/app/inventory", "success", "物品已归档，历史记录已保留"));
}

export async function searchBarcodeForOperation(code: string) {
  const context = await requireUserContext();
  const [barcode] = await db
    .select({ itemId: itemBarcodes.itemId })
    .from(itemBarcodes)
    .where(and(eq(itemBarcodes.householdId, context.household.id), eq(itemBarcodes.code, code)))
    .limit(1);
  return barcode?.itemId ?? null;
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

function emptyToNull(value: string | undefined) {
  return value && value.trim().length > 0 ? value.trim() : null;
}

function isStrictIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function consumeSuccessMessage(movements: Array<{ quantity: string; unit: string }>) {
  if (movements.length === 0) return "消耗已记录，库存已扣减";

  const total = movements.reduce((sum, movement) => sum.plus(movement.quantity), new Decimal(0));
  const unit = movements[0]?.unit ?? "";
  const quantity = unit ? `${total.toString()} ${unit}` : total.toString();

  return `消耗已记录：已按 FEFO 从 ${movements.length} 个批次扣减 ${quantity}`;
}

function inboundErrorPath(formData: FormData) {
  const params = new URLSearchParams();
  const itemId = optionalFormString(formData, "itemId");
  const shoppingListItemId = optionalFormString(formData, "shoppingListItemId");
  if (itemId) params.set("itemId", itemId);
  if (shoppingListItemId) params.set("shoppingListItemId", shoppingListItemId);
  const query = params.toString();
  return query ? `/app/inbound?${query}` : "/app/inbound";
}

function consumeErrorPath(formData: FormData) {
  const itemId = optionalFormString(formData, "itemId");
  return itemId ? `/app/consume?itemId=${encodeURIComponent(itemId)}` : "/app/consume";
}

function itemDetailPathFromForm(formData: FormData) {
  const itemId = optionalFormString(formData, "itemId");
  return itemId ? `/app/items/${itemId}` : "/app/inventory";
}

function normalizeExistingPhotoPath(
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

function revalidateCategoryPaths() {
  revalidatePath("/app/settings/categories");
  revalidatePath("/app/inventory");
  revalidatePath("/app/items/new");
}

function revalidateLocationPaths() {
  revalidatePath("/app/settings/locations");
  revalidatePath("/app/inventory");
  revalidatePath("/app/items/new");
  revalidatePath("/app/inbound");
}

function categoryLifecycleMessage(intent: string) {
  if (intent === "activate") return "分类已启用";
  if (intent === "deactivate") return "分类已停用";
  return "分类已归档";
}

function locationLifecycleMessage(intent: string) {
  if (intent === "activate") return "存放位置已启用";
  if (intent === "deactivate") return "存放位置已停用";
  return "存放位置已归档";
}

function positiveOrNull(value: string | undefined) {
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
