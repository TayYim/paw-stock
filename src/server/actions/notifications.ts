"use server";

import { and, eq, isNull, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { db } from "@/db/client";
import { notifications } from "@/db/schema";
import { messageUrl } from "@/lib/form-data";
import { assertCan } from "@/lib/permissions";
import { requireUserContext } from "@/lib/session";

export async function markNotificationReadAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "notifications:read");
  const notificationId = z.string().uuid().parse(formData.get("notificationId"));

  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.id, notificationId),
        eq(notifications.householdId, context.household.id),
        or(eq(notifications.userId, context.user.id), isNull(notifications.userId)),
        isNull(notifications.readAt),
      ),
    );

  revalidatePath("/app/notifications");
  redirect(notificationMessageUrl(formData, "通知已标记为已读"));
}

export async function markAllNotificationsReadAction(formData: FormData) {
  const context = await requireUserContext();
  assertCan(context.role, "notifications:read");

  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.householdId, context.household.id),
        or(eq(notifications.userId, context.user.id), isNull(notifications.userId)),
        isNull(notifications.readAt),
      ),
    );

  revalidatePath("/app/notifications");
  redirect(notificationMessageUrl(formData, "全部通知已读"));
}

function notificationMessageUrl(formData: FormData, message: string) {
  const filter = z.enum(["all", "unread", "read"]).catch("all").parse(formData.get("filter"));
  const path = filter === "all" ? "/app/notifications" : `/app/notifications?filter=${filter}`;
  return messageUrl(path, "success", message);
}
