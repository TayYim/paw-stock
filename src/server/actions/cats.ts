"use server";

import Decimal from "decimal.js";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { db } from "@/db/client";
import { catItemPreferences, cats, healthEvents, items, stockMovements } from "@/db/schema";
import { parseStoredUploadPath } from "@/app/api/upload/helpers";
import { messageUrl, parseFormData } from "@/lib/form-data";
import { assertCan } from "@/lib/permissions";
import { requireUserContext } from "@/lib/session";
import { parseAndValidateCustomFields } from "@/server/custom-fields";
import { hasUploadFile, saveImageUpload } from "@/server/uploads";

const uuidString = z.string().uuid("请选择有效记录");
const optionalUuid = z.preprocess(
  (value) => (typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined),
  z.string().uuid().optional(),
);
const optionalIsoDateString = (message: string) =>
  z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || isStrictIsoDate(value), message);
const healthEventTypes = [
  "vomit",
  "soft_stool",
  "diarrhea",
  "appetite_loss",
  "medicine",
  "vet_visit",
  "vaccine",
  "deworming",
  "weight",
  "cough",
  "skin",
  "other",
] as const;
const optionalHealthSeverity = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : undefined))
  .pipe(z.enum(["low", "medium", "high"]).optional());
const occurredAtString = z
  .string()
  .trim()
  .min(1, "请选择发生时间")
  .refine((value) => !Number.isNaN(new Date(value).getTime()), "请输入有效发生时间");
const optionalWeightKg = z
  .string()
  .trim()
  .optional()
  .transform((value, ctx) => {
    if (!value) return null;

    let decimal: Decimal;
    try {
      decimal = new Decimal(value);
    } catch {
      ctx.addIssue({ code: "custom", message: "体重必须是有效数字" });
      return z.NEVER;
    }

    if (!decimal.isFinite()) {
      ctx.addIssue({ code: "custom", message: "体重必须是有效数字" });
      return z.NEVER;
    }

    if (decimal.lt(0)) {
      ctx.addIssue({ code: "custom", message: "体重不能为负数" });
      return z.NEVER;
    }

    return decimal.toString();
  });

export async function createCatAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "cats:create");
  const values = parseCatForm(formData);
  const customFields = await parseAndValidateCustomFields(
    context.household.id,
    "cat",
    formData.get("customFields"),
  );

  const [cat] = await db
    .insert(cats)
    .values({
      householdId: context.household.id,
      ...values,
      photoPath: null,
      customFields,
    })
    .returning();

  const uploadedPhoto = formData.get("photoFile");
  if (hasUploadFile(uploadedPhoto)) {
    const saved = await saveImageUpload({
      householdId: context.household.id,
      target: { type: "cat", id: cat.id },
      file: uploadedPhoto,
    });
    await db
      .update(cats)
      .set({ photoPath: saved.path, updatedAt: new Date() })
      .where(and(eq(cats.id, cat.id), eq(cats.householdId, context.household.id)));
  }

  revalidatePath("/app/cats");
  redirect(messageUrl(`/app/cats/${cat.id}`, "success", "猫咪档案已创建"));
}

export async function updateCatAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "cats:update");
  const catId = z.string().uuid().parse(formData.get("catId"));
  const values = {
    ...parseCatForm(formData),
    photoPath: normalizeExistingPhotoPath(formData.get("photoPath"), context.household.id, {
      type: "cat",
      id: catId,
    }),
  };
  const [existing] = await db
    .select({ customFields: cats.customFields })
    .from(cats)
    .where(and(eq(cats.id, catId), eq(cats.householdId, context.household.id), isNull(cats.deletedAt)))
    .limit(1);
  if (!existing) throw new Error("猫咪不存在或无权访问");
  const customFields = await parseAndValidateCustomFields(
    context.household.id,
    "cat",
    formData.get("customFields"),
    existing.customFields,
  );

  await db
    .update(cats)
    .set({ ...values, customFields, updatedAt: new Date() })
    .where(and(eq(cats.id, catId), eq(cats.householdId, context.household.id)));

  const uploadedPhoto = formData.get("photoFile");
  if (hasUploadFile(uploadedPhoto)) {
    const saved = await saveImageUpload({
      householdId: context.household.id,
      target: { type: "cat", id: catId },
      file: uploadedPhoto,
    });
    await db
      .update(cats)
      .set({ photoPath: saved.path, updatedAt: new Date() })
      .where(and(eq(cats.id, catId), eq(cats.householdId, context.household.id)));
  }

  revalidatePath(`/app/cats/${catId}`);
  redirect(messageUrl(`/app/cats/${catId}`, "success", "猫咪档案已更新"));
}

export async function deleteCatAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "cats:delete");
  const catId = z.string().uuid().parse(formData.get("catId"));

  await db
    .update(cats)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(cats.id, catId), eq(cats.householdId, context.household.id)));

  revalidatePath("/app/cats");
  redirect(messageUrl("/app/cats", "success", "猫咪已软删除，历史记录已保留"));
}

export async function upsertPreferenceAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "preferences:upsert");
  const values = parseFormData(
    z.object({
      catId: uuidString,
      itemId: uuidString,
      rating: z
        .string()
        .trim()
        .transform((value) => (value.length > 0 ? Number(value) : null))
        .pipe(z.number().min(1).max(5).nullable()),
      preferenceLabel: z.enum(["love", "like", "neutral", "dislike", "refuse", "unknown"]),
      reactionTags: z.string().trim().optional(),
      suspectedProblem: z.string().optional(),
      lastObservedAt: optionalIsoDateString("请输入有效观察日期"),
      notes: z.string().trim().optional(),
    }),
    formData,
  );

  await db.transaction(async (tx) => {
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
    const [item] = await tx
      .select({ id: items.id })
      .from(items)
      .where(
        and(
          eq(items.id, values.itemId),
          eq(items.householdId, context.household.id),
          isNull(items.deletedAt),
        ),
      )
      .limit(1);
    if (!cat || !item) throw new Error("猫咪或物品不存在");

    await tx
      .insert(catItemPreferences)
      .values({
        householdId: context.household.id,
        catId: values.catId,
        itemId: values.itemId,
        rating: values.rating,
        preferenceLabel: values.preferenceLabel,
        reactionTags: splitTags(values.reactionTags),
        suspectedProblem: values.suspectedProblem === "on",
        lastObservedAt: emptyToNull(values.lastObservedAt),
        notes: emptyToNull(values.notes),
      })
      .onConflictDoUpdate({
        target: [
          catItemPreferences.householdId,
          catItemPreferences.catId,
          catItemPreferences.itemId,
        ],
        set: {
          rating: values.rating,
          preferenceLabel: values.preferenceLabel,
          reactionTags: splitTags(values.reactionTags),
          suspectedProblem: values.suspectedProblem === "on",
          lastObservedAt: emptyToNull(values.lastObservedAt),
          notes: emptyToNull(values.notes),
          updatedAt: new Date(),
        },
      });
  });

  revalidatePath(`/app/cats/${values.catId}`);
  revalidatePath(`/app/items/${values.itemId}`);
  redirect(messageUrl(`/app/cats/${values.catId}`, "success", "偏好记录已保存"));
}

export async function createHealthEventAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "health:create");
  const values = parseFormData(
    z.object({
      catId: uuidString,
      eventType: z.enum(healthEventTypes),
      severity: optionalHealthSeverity,
      occurredAt: occurredAtString,
      relatedItemId: optionalUuid,
      relatedStockMovementId: optionalUuid,
      title: z.string().trim().min(1, "请输入标题"),
      description: z.string().trim().min(1, "请输入描述"),
      treatment: z.string().trim().optional(),
      vetVisited: z.string().optional(),
      customFields: z.string().trim().optional(),
    }),
    formData,
  );
  const customFields = await parseAndValidateCustomFields(
    context.household.id,
    "health_event",
    values.customFields,
  );

  const [event] = await db.transaction(async (tx) => {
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

    let relatedItemId = values.relatedItemId;

    if (relatedItemId) {
      const [item] = await tx
        .select({ id: items.id })
        .from(items)
        .where(
          and(
            eq(items.id, relatedItemId),
            eq(items.householdId, context.household.id),
            isNull(items.deletedAt),
          ),
        )
        .limit(1);
      if (!item) throw new Error("关联物品不存在或无权访问");
    }

    if (values.relatedStockMovementId) {
      const [movement] = await tx
        .select({
          id: stockMovements.id,
          itemId: stockMovements.itemId,
          catId: stockMovements.catId,
          type: stockMovements.type,
        })
        .from(stockMovements)
        .where(
          and(
            eq(stockMovements.id, values.relatedStockMovementId),
            eq(stockMovements.householdId, context.household.id),
          ),
        )
        .limit(1);
      if (!movement) throw new Error("关联消耗记录不存在或无权访问");
      validateRelatedHealthMovement(movement, {
        catId: values.catId,
        relatedItemId,
      });
      relatedItemId ??= movement.itemId;
    }

    return tx
      .insert(healthEvents)
      .values({
        householdId: context.household.id,
        catId: values.catId,
        eventType: values.eventType,
        severity: values.severity,
        occurredAt: new Date(values.occurredAt),
        relatedItemId: relatedItemId ?? null,
        relatedStockMovementId: values.relatedStockMovementId,
        title: values.title,
        description: values.description,
        treatment: emptyToNull(values.treatment),
        vetVisited: values.vetVisited === "on",
        customFields,
        createdByUserId: context.user.id,
      })
      .returning();
  });

  revalidatePath(`/app/cats/${values.catId}`);
  if (event.relatedItemId) revalidatePath(`/app/items/${event.relatedItemId}`);
  redirect(messageUrl(`/app/cats/${event.catId}`, "success", "健康事件已记录"));
}

export async function updateHealthEventAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "health:update");
  const values = parseFormData(
    z.object({
      healthEventId: uuidString,
      eventType: z.enum(healthEventTypes),
      severity: optionalHealthSeverity,
      occurredAt: occurredAtString,
      relatedItemId: optionalUuid,
      relatedStockMovementId: optionalUuid,
      title: z.string().trim().min(1, "请输入标题"),
      description: z.string().trim().min(1, "请输入描述"),
      treatment: z.string().trim().optional(),
      vetVisited: z.string().optional(),
      customFields: z.string().trim().optional(),
    }),
    formData,
  );
  const event = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        catId: healthEvents.catId,
        relatedItemId: healthEvents.relatedItemId,
        customFields: healthEvents.customFields,
      })
      .from(healthEvents)
      .where(
        and(
          eq(healthEvents.id, values.healthEventId),
          eq(healthEvents.householdId, context.household.id),
          isNull(healthEvents.deletedAt),
        ),
      )
      .limit(1);
    if (!existing) throw new Error("健康事件不存在或无权访问");

    const [eventCat] = await tx
      .select({ id: cats.id })
      .from(cats)
      .where(
        and(
          eq(cats.id, existing.catId),
          eq(cats.householdId, context.household.id),
          isNull(cats.deletedAt),
        ),
      )
      .limit(1);
    if (!eventCat) throw new Error("健康事件不存在或无权访问");

    const customFields = await parseAndValidateCustomFields(
      context.household.id,
      "health_event",
      values.customFields,
      existing.customFields,
    );

    let relatedItemId = values.relatedItemId;

    if (relatedItemId) {
      const [item] = await tx
        .select({ id: items.id })
        .from(items)
        .where(
          and(
            eq(items.id, relatedItemId),
            eq(items.householdId, context.household.id),
            isNull(items.deletedAt),
          ),
        )
        .limit(1);
      if (!item) throw new Error("关联物品不存在或无权访问");
    }

    if (values.relatedStockMovementId) {
      const [movement] = await tx
        .select({
          id: stockMovements.id,
          itemId: stockMovements.itemId,
          catId: stockMovements.catId,
          type: stockMovements.type,
        })
        .from(stockMovements)
        .where(
          and(
            eq(stockMovements.id, values.relatedStockMovementId),
            eq(stockMovements.householdId, context.household.id),
          ),
        )
        .limit(1);
      if (!movement) throw new Error("关联消耗记录不存在或无权访问");
      validateRelatedHealthMovement(movement, {
        catId: existing.catId,
        relatedItemId,
      });
      relatedItemId ??= movement.itemId;
    }

    const [updated] = await tx
      .update(healthEvents)
      .set({
        eventType: values.eventType,
        severity: values.severity ?? null,
        occurredAt: new Date(values.occurredAt),
        relatedItemId: relatedItemId ?? null,
        relatedStockMovementId: values.relatedStockMovementId ?? null,
        title: values.title,
        description: values.description,
        treatment: emptyToNull(values.treatment),
        vetVisited: values.vetVisited === "on",
        customFields,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(healthEvents.id, values.healthEventId),
          eq(healthEvents.householdId, context.household.id),
          isNull(healthEvents.deletedAt),
        ),
      )
      .returning({
        catId: healthEvents.catId,
        relatedItemId: healthEvents.relatedItemId,
      });
    if (!updated) throw new Error("健康事件不存在或无权访问");

    return {
      ...updated,
      previousRelatedItemId: existing.relatedItemId,
    };
  });

  revalidatePath(`/app/cats/${event.catId}`);
  if (event.previousRelatedItemId) revalidatePath(`/app/items/${event.previousRelatedItemId}`);
  if (event.relatedItemId && event.relatedItemId !== event.previousRelatedItemId) {
    revalidatePath(`/app/items/${event.relatedItemId}`);
  }
  redirect(messageUrl(`/app/cats/${event.catId}`, "success", "健康事件已更新"));
}

export async function deleteHealthEventAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "health:update");
  const healthEventId = z.string().uuid().parse(formData.get("healthEventId"));

  const [event] = await db
    .update(healthEvents)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(healthEvents.id, healthEventId), eq(healthEvents.householdId, context.household.id)))
    .returning();

  redirect(messageUrl(`/app/cats/${event.catId}`, "success", "健康事件已删除"));
}

function parseCatForm(formData: FormData) {
  const values = parseFormData(
    z.object({
      name: z.string().trim().min(1, "请输入猫咪名字"),
      photoPath: z.string().trim().optional(),
      birthDate: optionalIsoDateString("请输入有效生日"),
      sex: z.enum(["unknown", "male", "female"]),
      neutered: z.string().optional(),
      weightKg: optionalWeightKg,
      currentStatus: z.enum(["normal", "watch", "sick", "recovering", "other"]),
      medicalSummary: z.string().trim().optional(),
      notes: z.string().trim().optional(),
    }),
    formData,
  );

  return {
    name: values.name,
    photoPath: emptyToNull(values.photoPath),
    birthDate: emptyToNull(values.birthDate),
    sex: values.sex,
    neutered: values.neutered === "on",
    weightKg: values.weightKg,
    currentStatus: values.currentStatus,
    medicalSummary: emptyToNull(values.medicalSummary),
    notes: emptyToNull(values.notes),
  };
}

function normalizeExistingPhotoPath(
  value: unknown,
  householdId: string,
  target: { type: "cat" | "item"; id: string },
) {
  if (typeof value !== "string" || value.trim().length === 0) return null;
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

function validateRelatedHealthMovement(
  movement: {
    itemId: string;
    catId: string | null;
    type: string;
  },
  values: {
    catId: string;
    relatedItemId?: string;
  },
) {
  if (movement.type !== "consume") {
    throw new Error("只能关联消耗记录");
  }
  if (movement.catId && movement.catId !== values.catId) {
    throw new Error("关联消耗记录不属于该猫咪");
  }
  if (values.relatedItemId && movement.itemId !== values.relatedItemId) {
    throw new Error("关联消耗记录与关联物品不一致");
  }
}

function splitTags(value: string | undefined) {
  if (!value) return [];
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function emptyToNull(value: string | undefined) {
  return value && value.trim().length > 0 ? value.trim() : null;
}

function isStrictIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
