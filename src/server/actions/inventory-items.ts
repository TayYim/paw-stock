"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { parseAndValidateCustomFields } from "@/server/custom-fields";
import { hasUploadFile, saveImageUpload } from "@/server/uploads";
import { db } from "@/db/client";
import { itemBarcodes, itemCategories, items, storageLocations } from "@/db/schema";
import {
  FormValidationError,
  messageUrl,
  parseFormData,
  userFacingErrorMessage,
} from "@/lib/form-data";
import { assertCan } from "@/lib/permissions";
import { requireUserContext } from "@/lib/session";

import {
  emptyToNull,
  normalizeExistingPhotoPath,
  optionalUuid,
  positiveOrNull,
  uuidString,
} from "./inventory-shared";

const DEFAULT_ITEM_CATEGORY_NAME = "默认分类";

export async function createItemAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "items:manage");
  const values = parseFormData(
    z.object({
      name: z.string().trim().min(1, "请输入物品名称"),
      categoryId: optionalUuid,
      brand: z.string().trim().optional(),
      spec: z.string().trim().optional(),
      defaultUnit: z.string().trim().min(1, "请输入默认单位"),
      defaultLocationId: optionalUuid,
      lowStockThreshold: z.string().trim().optional(),
      trackExpiration: z.string().optional(),
      notes: z.string().trim().optional(),
      barcode: z.string().trim().optional(),
      customFields: z.string().trim().optional(),
      redirectTo: z.enum(["item", "inbound"]).optional(),
    }),
    formData,
  );
  const customFields = await parseAndValidateCustomFields(
    context.household.id,
    "item",
    formData,
  );

  const createdItem = await db.transaction(async (tx) => {
    let categoryId = values.categoryId;
    if (categoryId) {
      const [category] = await tx
        .select({ id: itemCategories.id })
        .from(itemCategories)
        .where(
          and(
            eq(itemCategories.id, categoryId),
            eq(itemCategories.householdId, context.household.id),
          ),
        )
        .limit(1);
      if (!category) throw new Error("分类不存在或无权访问");
    } else {
      const [existingDefaultCategory] = await tx
        .select({ id: itemCategories.id })
        .from(itemCategories)
        .where(
          and(
            eq(itemCategories.householdId, context.household.id),
            eq(itemCategories.name, DEFAULT_ITEM_CATEGORY_NAME),
          ),
        )
        .limit(1);

      if (existingDefaultCategory) {
        categoryId = existingDefaultCategory.id;
      } else {
        const [defaultCategory] = await tx
          .insert(itemCategories)
          .values({
            householdId: context.household.id,
            name: DEFAULT_ITEM_CATEGORY_NAME,
          })
          .returning({ id: itemCategories.id });
        categoryId = defaultCategory.id;
      }
    }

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
        categoryId,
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
  revalidatePath("/app/inbound");
  const destination =
    values.redirectTo === "inbound"
      ? messageUrl(
          `/app/inbound?itemId=${createdItem.id}`,
          "success",
          "物品已创建，请继续填写入库批次",
        )
      : messageUrl(`/app/items/${createdItem.id}`, "success", "物品已创建");
  redirect(destination);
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
      formData,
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
