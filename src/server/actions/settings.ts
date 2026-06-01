"use server";

import { and, count, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { db } from "@/db/client";
import {
  customFieldDefinitions,
  householdMembers,
  households,
  invitations,
  user,
} from "@/db/schema";
import {
  ACTIVE_HOUSEHOLD_COOKIE,
  safeActiveHouseholdRedirect,
} from "@/lib/active-household";
import { messageUrl, parseFormData } from "@/lib/form-data";
import {
  assertCan,
  canChangeMemberRole,
  canCreateInvitationForRole,
  canRemoveMemberRole,
  type HouseholdRole,
} from "@/lib/permissions";
import { requireUserContext } from "@/lib/session";

const uuidString = z.string().uuid("请选择有效记录");

export async function switchActiveHouseholdAction(formData: FormData) {
  const context = await requireUserContext();
  const values = parseFormData(
    z.object({
      householdId: uuidString,
      redirectTo: z.string().trim().optional(),
    }),
    formData,
  );

  const [membership] = await db
    .select({ id: householdMembers.id })
    .from(householdMembers)
    .where(
      and(
        eq(householdMembers.userId, context.user.id),
        eq(householdMembers.householdId, values.householdId),
      ),
    )
    .limit(1);

  if (!membership) throw new Error("家庭不存在或无权访问");

  (await cookies()).set(ACTIVE_HOUSEHOLD_COOKIE, values.householdId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  revalidatePath("/app");
  redirect(safeActiveHouseholdRedirect(values.redirectTo));
}

export async function updateHouseholdAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "settings:update");
  const values = parseFormData(
    z.object({
      name: z.string().trim().min(1, "请输入家庭名称"),
      timezone: z.string().trim().min(1, "请输入时区"),
      expirationWarningDays: z.coerce.number().int().min(1).max(365),
      lowStockNotificationEnabled: z.string().optional(),
      expirationNotificationEnabled: z.string().optional(),
    }),
    formData,
  );

  await db
    .update(households)
    .set({
      name: values.name,
      timezone: values.timezone,
      expirationWarningDays: values.expirationWarningDays,
      lowStockNotificationEnabled: values.lowStockNotificationEnabled === "on",
      expirationNotificationEnabled: values.expirationNotificationEnabled === "on",
      updatedAt: new Date(),
    })
    .where(eq(households.id, context.household.id));

  revalidatePath("/app/settings");
  redirect(messageUrl("/app/settings", "success", "家庭设置已更新"));
}

export async function archiveHouseholdAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "households:archive");
  const values = parseFormData(
    z.object({
      confirmation: z.string().trim().min(1, "请输入家庭名称确认归档"),
    }),
    formData,
  );

  if (values.confirmation !== context.household.name) {
    redirect(
      messageUrl("/app/settings", "error", "请输入当前家庭名称以确认归档", {
        field: "confirmation",
      }),
    );
  }

  await db
    .update(households)
    .set({ archivedAt: new Date(), updatedAt: new Date() })
    .where(eq(households.id, context.household.id));

  (await cookies()).delete(ACTIVE_HOUSEHOLD_COOKIE);
  revalidatePath("/app");
  redirect(messageUrl("/app", "success", "家庭已归档"));
}

export async function createInvitationAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "invitations:create");
  const values = parseFormData(
    z.object({
      role: z.enum(["admin", "member", "viewer"]),
      expiresInDays: z.coerce.number().int().min(1).max(90),
    }),
    formData,
  );

  if (!canCreateInvitationForRole(context.role, values.role)) {
    throw new Error(values.role === "admin" ? "只有 owner 可以邀请管理员" : "无权限生成该角色的邀请码");
  }

  const code = crypto.randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const expiresAt = new Date(Date.now() + values.expiresInDays * 24 * 60 * 60 * 1000);

  await db.insert(invitations).values({
    householdId: context.household.id,
    code,
    role: values.role,
    expiresAt,
    createdByUserId: context.user.id,
  });

  revalidatePath("/app/settings/invitations");
  redirect(messageUrl("/app/settings/invitations", "success", `邀请码已生成：${code}`));
}

export async function revokeInvitationAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "invitations:create");
  const invitationId = z.string().uuid().parse(formData.get("invitationId"));

  await db
    .update(invitations)
    .set({ usedAt: new Date(), usedByUserId: context.user.id })
    .where(and(eq(invitations.id, invitationId), eq(invitations.householdId, context.household.id)));

  revalidatePath("/app/settings/invitations");
  redirect(messageUrl("/app/settings/invitations", "success", "邀请码已作废"));
}

export async function updateMemberRoleAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "members:manage");
  const values = parseFormData(
    z.object({
      memberId: z.string().uuid(),
      role: z.enum(["owner", "admin", "member", "viewer"]),
    }),
    formData,
  );

  const currentRole = await loadHouseholdMemberRole(context.household.id, values.memberId);
  if (!canChangeMemberRole(context.role, currentRole, values.role)) {
    throw new Error(memberRoleBoundaryMessage(currentRole, values.role));
  }
  await preventOwnerLoss(context.household.id, values.memberId, currentRole, values.role);

  await db
    .update(householdMembers)
    .set({ role: values.role, updatedAt: new Date() })
    .where(
      and(
        eq(householdMembers.id, values.memberId),
        eq(householdMembers.householdId, context.household.id),
      ),
    );

  revalidatePath("/app/settings/members");
  redirect(messageUrl("/app/settings/members", "success", "成员角色已更新"));
}

export async function removeMemberAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "members:manage");
  const memberId = z.string().uuid().parse(formData.get("memberId"));
  const currentRole = await loadHouseholdMemberRole(context.household.id, memberId);

  if (!canRemoveMemberRole(context.role, currentRole)) {
    throw new Error(currentRole === "owner" ? "只有 owner 可以移除 owner" : "只有 owner 可以管理管理员");
  }

  if (currentRole === "owner") {
    await preventOwnerLoss(context.household.id, memberId, currentRole, "viewer");
  }

  await db
    .delete(householdMembers)
    .where(
      and(eq(householdMembers.id, memberId), eq(householdMembers.householdId, context.household.id)),
    );

  revalidatePath("/app/settings/members");
  redirect(messageUrl("/app/settings/members", "success", "成员已移除"));
}

export async function upsertCustomFieldAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "custom-fields:manage");
  const values = parseFormData(
    z.object({
      id: z.string().trim().optional(),
      entityType: z.enum(["cat", "item", "stock_lot", "health_event"]),
      key: z.string().trim().min(1, "请输入字段 key"),
      label: z.string().trim().min(1, "请输入字段名称"),
      fieldType: z.enum(["text", "number", "date", "boolean", "select", "multi_select", "rating"]),
      options: z.string().trim().optional(),
      ratingMin: z.string().trim().optional(),
      ratingMax: z.string().trim().optional(),
      ratingStep: z.string().trim().optional(),
      required: z.string().optional(),
      sortOrder: z.coerce.number().int().default(0),
      active: z.string().optional(),
    }),
    formData,
  );

  const options = parseOptions(values.fieldType, values.options, {
    min: values.ratingMin,
    max: values.ratingMax,
    step: values.ratingStep,
  });
  if (values.id) {
    await db
      .update(customFieldDefinitions)
      .set({
        entityType: values.entityType,
        key: values.key,
        label: values.label,
        fieldType: values.fieldType,
        options,
        required: values.required === "on",
        sortOrder: values.sortOrder,
        active: values.active === "on",
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(customFieldDefinitions.id, values.id),
          eq(customFieldDefinitions.householdId, context.household.id),
        ),
      );
  } else {
    await db.insert(customFieldDefinitions).values({
      householdId: context.household.id,
      entityType: values.entityType,
      key: values.key,
      label: values.label,
      fieldType: values.fieldType,
      options,
      required: values.required === "on",
      sortOrder: values.sortOrder,
      active: values.active !== "off",
    });
  }

  revalidatePath("/app/settings/custom-fields");
  redirect(messageUrl("/app/settings/custom-fields", "success", "自定义字段已保存"));
}

async function loadHouseholdMemberRole(householdId: string, memberId: string) {
  const [member] = await db
    .select({ role: householdMembers.role })
    .from(householdMembers)
    .where(and(eq(householdMembers.id, memberId), eq(householdMembers.householdId, householdId)))
    .limit(1);

  if (!member) throw new Error("成员不存在");
  return member.role;
}

async function preventOwnerLoss(
  householdId: string,
  memberId: string,
  currentRole: HouseholdRole,
  nextRole: HouseholdRole,
) {
  if (currentRole !== "owner" || nextRole === "owner") return;

  const [{ ownerCount }] = await db
    .select({ ownerCount: count() })
    .from(householdMembers)
    .where(
      and(
        eq(householdMembers.householdId, householdId),
        eq(householdMembers.role, "owner"),
        ne(householdMembers.id, memberId),
      ),
    );

  if (ownerCount === 0) {
    throw new Error("家庭至少需要保留一个 owner");
  }
}

function parseOptions(
  fieldType: "text" | "number" | "date" | "boolean" | "select" | "multi_select" | "rating",
  value: string | undefined,
  rating: { min?: string; max?: string; step?: string },
) {
  if (fieldType === "rating") {
    const min = parseOptionalNumber(rating.min) ?? 1;
    const max = parseOptionalNumber(rating.max) ?? 5;
    const step = parsePositiveNumber(rating.step) ?? 1;
    return min <= max ? { min, max, step } : { min: 1, max: 5, step: 1 };
  }

  if (!value || value.trim().length === 0) return null;
  return {
    choices: value
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
  };
}

function parseOptionalNumber(value: string | undefined) {
  if (!value || value.trim().length === 0) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parsePositiveNumber(value: string | undefined) {
  const parsed = parseOptionalNumber(value);
  return parsed !== undefined && parsed > 0 ? parsed : undefined;
}

function memberRoleBoundaryMessage(currentRole: HouseholdRole, nextRole: HouseholdRole) {
  if (currentRole === "owner" || nextRole === "owner") return "只有 owner 可以转移 owner 角色";
  if (currentRole === "admin" || nextRole === "admin") return "只有 owner 可以管理管理员";
  return "无权限管理该成员角色";
}

export async function listMembersForSettings() {
  const context = await requireUserContext();
  return db
    .select({
      id: householdMembers.id,
      role: householdMembers.role,
      userId: householdMembers.userId,
      name: user.name,
      email: user.email,
      createdAt: householdMembers.createdAt,
    })
    .from(householdMembers)
    .innerJoin(user, eq(householdMembers.userId, user.id))
    .where(eq(householdMembers.householdId, context.household.id));
}
