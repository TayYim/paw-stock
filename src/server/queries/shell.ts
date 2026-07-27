import { and, eq, isNull, or } from "drizzle-orm";

import { db } from "@/db/client";
import { notifications, shoppingListItems } from "@/db/schema";
import type { UserContext } from "@/lib/session";

export type ShellData = {
  unreadNotifications: number;
  shoppingNeeded: number;
};

export async function getShellData(context: UserContext): Promise<ShellData> {
  const [notificationRows, shoppingRows] = await Promise.all([
    db
      .select({ id: notifications.id })
      .from(notifications)
      .where(
        and(
          eq(notifications.householdId, context.household.id),
          or(eq(notifications.userId, context.user.id), isNull(notifications.userId)),
          isNull(notifications.readAt),
        ),
      ),
    db
      .select({ id: shoppingListItems.id })
      .from(shoppingListItems)
      .where(
        and(eq(shoppingListItems.householdId, context.household.id), eq(shoppingListItems.status, "needed")),
      ),
  ]);

  return {
    unreadNotifications: notificationRows.length,
    shoppingNeeded: shoppingRows.length,
  };
}
