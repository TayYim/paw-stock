import { and, desc, eq, gt, isNull, or, sql } from "drizzle-orm";

import { db } from "@/db/client";
import { cats, healthEvents, items, notifications, shoppingListItems, stockLots, stockMovements } from "@/db/schema";
import { getExpirationStatus, getTodayInTimeZone } from "@/lib/expiration";
import { getLowStockStatus } from "@/lib/low-stock";
import { requireUserContext } from "@/lib/session";

export async function getDashboardData() {
  const context = await requireUserContext();
  const today = getTodayInTimeZone(context.household.timezone);

  const [catRows, movementRows, healthRows, notificationRows, shoppingRows, itemRows, lotRows] =
    await Promise.all([
      db
        .select({ id: cats.id, name: cats.name, currentStatus: cats.currentStatus })
        .from(cats)
        .where(and(eq(cats.householdId, context.household.id), isNull(cats.deletedAt)))
        .orderBy(cats.name)
        .limit(8),
      db
        .select({
          id: stockMovements.id,
          itemId: stockMovements.itemId,
          type: stockMovements.type,
          quantity: stockMovements.quantity,
          unit: stockMovements.unit,
          createdAt: stockMovements.createdAt,
          itemName: items.name,
        })
        .from(stockMovements)
        .innerJoin(
          items,
          and(eq(stockMovements.itemId, items.id), eq(items.householdId, context.household.id)),
        )
        .where(eq(stockMovements.householdId, context.household.id))
        .orderBy(desc(stockMovements.createdAt))
        .limit(5),
      db
        .select({
          id: healthEvents.id,
          catId: healthEvents.catId,
          title: healthEvents.title,
          severity: healthEvents.severity,
          occurredAt: healthEvents.occurredAt,
          catName: cats.name,
        })
        .from(healthEvents)
        .innerJoin(
          cats,
          and(eq(healthEvents.catId, cats.id), eq(cats.householdId, context.household.id)),
        )
        .where(and(eq(healthEvents.householdId, context.household.id), isNull(healthEvents.deletedAt)))
        .orderBy(desc(healthEvents.occurredAt))
        .limit(5),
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
      db
        .select({
          id: items.id,
          name: items.name,
          active: items.active,
          lowStockThreshold: items.lowStockThreshold,
          defaultUnit: items.defaultUnit,
          currentQuantity: sql<string>`coalesce(sum(${stockLots.currentQuantity}), 0)`,
        })
        .from(items)
        .leftJoin(
          stockLots,
          and(
            eq(stockLots.itemId, items.id),
            eq(stockLots.householdId, context.household.id),
            eq(stockLots.status, "active"),
            gt(stockLots.currentQuantity, "0"),
          ),
        )
        .where(and(eq(items.householdId, context.household.id), isNull(items.deletedAt)))
        .groupBy(items.id)
        .limit(200),
      db
        .select({
          id: stockLots.id,
          expirationDate: stockLots.expirationDate,
        })
        .from(stockLots)
        .innerJoin(
          items,
          and(eq(stockLots.itemId, items.id), eq(items.householdId, context.household.id)),
        )
        .where(
          and(
            eq(stockLots.householdId, context.household.id),
            eq(stockLots.status, "active"),
            gt(stockLots.currentQuantity, "0"),
            eq(items.trackExpiration, true),
            eq(items.active, true),
            isNull(items.deletedAt),
          ),
        ),
    ]);

  const lowStockCount = itemRows.filter((item) =>
    getLowStockStatus({
      active: item.active,
      currentQuantity: item.currentQuantity,
      lowStockThreshold: item.lowStockThreshold,
    }).isLow,
  ).length;

  const expirationCounts = lotRows.reduce(
    (counts, lot) => {
      const status = getExpirationStatus({
        expirationDate: lot.expirationDate,
        today,
        warningDays: context.household.expirationWarningDays,
      }).status;
      if (status === "expired") counts.expired += 1;
      if (status === "expiring") counts.expiring += 1;
      return counts;
    },
    { expiring: 0, expired: 0 },
  );

  return {
    context,
    cats: catRows,
    movements: movementRows,
    healthEvents: healthRows,
    unreadNotifications: notificationRows.length,
    shoppingNeeded: shoppingRows.length,
    lowStockCount,
    expiringCount: expirationCounts.expiring,
    expiredCount: expirationCounts.expired,
  };
}
