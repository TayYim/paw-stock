"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { db } from "@/db/client";
import { itemCategories, storageLocations } from "@/db/schema";
import { messageUrl, parseFormData } from "@/lib/form-data";
import { assertCan } from "@/lib/permissions";
import { requireUserContext } from "@/lib/session";

import { emptyToNull, sortOrderSchema, uuidString } from "./inventory-shared";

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
