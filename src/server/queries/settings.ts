import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";

import { db } from "@/db/client";
import {
  cats,
  customFieldDefinitions,
  healthEvents,
  householdMembers,
  households,
  invitations,
  itemCategories,
  items,
  notifications,
  shoppingListItems,
  stockLots,
  storageLocations,
  user,
} from "@/db/schema";
import { can, canCreateInvitationForRole } from "@/lib/permissions";
import { requireUserContext } from "@/lib/session";

export async function getSettingsHomeData() {
  const context = await requireUserContext();
  const [household] = await db
    .select()
    .from(households)
    .where(eq(households.id, context.household.id))
    .limit(1);

  return {
    context,
    household,
    canUpdateSettings: can(context.role, "settings:update"),
    canManageMembers: can(context.role, "members:manage"),
    canManageCategories: can(context.role, "categories:manage"),
    canManageLocations: can(context.role, "locations:manage"),
    canManageCustomFields: can(context.role, "custom-fields:manage"),
    canCreateInvitations: can(context.role, "invitations:create"),
    canExport: can(context.role, "export:run"),
    canArchiveHousehold: can(context.role, "households:archive"),
  };
}

export async function getCategoriesSettingsData() {
  const context = await requireUserContext();
  const categories = await db
    .select()
    .from(itemCategories)
    .where(eq(itemCategories.householdId, context.household.id))
    .orderBy(itemCategories.sortOrder, itemCategories.name);

  return {
    context,
    categories,
    canManageCategories: can(context.role, "categories:manage"),
  };
}

export async function getLocationsSettingsData() {
  const context = await requireUserContext();
  const locations = await db
    .select()
    .from(storageLocations)
    .where(eq(storageLocations.householdId, context.household.id))
    .orderBy(storageLocations.sortOrder, storageLocations.name);

  return {
    context,
    locations,
    canManageLocations: can(context.role, "locations:manage"),
  };
}

export async function getCustomFieldsSettingsData() {
  const context = await requireUserContext();
  const customFields = await db
    .select()
    .from(customFieldDefinitions)
    .where(eq(customFieldDefinitions.householdId, context.household.id))
    .orderBy(customFieldDefinitions.entityType, customFieldDefinitions.sortOrder, customFieldDefinitions.label);

  return {
    context,
    customFields,
    canManageCustomFields: can(context.role, "custom-fields:manage"),
  };
}

export async function getMembersSettingsData() {
  const context = await requireUserContext();
  const members = await db
    .select({
      id: householdMembers.id,
      role: householdMembers.role,
      userId: householdMembers.userId,
      name: user.name,
      email: user.email,
      image: user.image,
      createdAt: householdMembers.createdAt,
    })
    .from(householdMembers)
    .innerJoin(user, eq(householdMembers.userId, user.id))
    .where(eq(householdMembers.householdId, context.household.id))
    .orderBy(householdMembers.createdAt);

  return {
    context,
    members,
    canManageMembers: can(context.role, "members:manage"),
    canRemoveOwner: can(context.role, "members:remove-owner"),
  };
}

export async function getInvitationsSettingsData() {
  const context = await requireUserContext();
  const canCreateInvitations = can(context.role, "invitations:create");
  if (!canCreateInvitations) {
    return {
      context,
      invitations: [],
      canCreateInvitations,
      canCreateAdminInvitations: false,
      now: new Date(),
    };
  }

  const householdInvitations = await db
    .select({
      id: invitations.id,
      code: invitations.code,
      role: invitations.role,
      expiresAt: invitations.expiresAt,
      usedAt: invitations.usedAt,
      usedByUserId: invitations.usedByUserId,
      createdAt: invitations.createdAt,
      createdByName: user.name,
      createdByEmail: user.email,
    })
    .from(invitations)
    .innerJoin(user, eq(invitations.createdByUserId, user.id))
    .where(eq(invitations.householdId, context.household.id))
    .orderBy(desc(invitations.createdAt));

  return {
    context,
    invitations: householdInvitations,
    canCreateInvitations,
    canCreateAdminInvitations: canCreateInvitationForRole(context.role, "admin"),
    now: new Date(),
  };
}

export async function getExportSettingsData() {
  const context = await requireUserContext();
  return {
    context,
    canExport: can(context.role, "export:run"),
  };
}

export async function getShoppingPageData() {
  const context = await requireUserContext();
  const [shoppingItems, selectableItems] = await Promise.all([
    db
      .select({
        id: shoppingListItems.id,
        itemId: shoppingListItems.itemId,
        itemName: items.name,
        brand: items.brand,
        desiredQuantity: shoppingListItems.desiredQuantity,
        unit: shoppingListItems.unit,
        reason: shoppingListItems.reason,
        status: shoppingListItems.status,
        note: shoppingListItems.note,
        createdAt: shoppingListItems.createdAt,
        updatedAt: shoppingListItems.updatedAt,
      })
      .from(shoppingListItems)
      .innerJoin(
        items,
        and(eq(shoppingListItems.itemId, items.id), eq(items.householdId, context.household.id)),
      )
      .where(eq(shoppingListItems.householdId, context.household.id))
      .orderBy(shoppingListItems.status, desc(shoppingListItems.updatedAt)),
    db
      .select({
        id: items.id,
        name: items.name,
        brand: items.brand,
        defaultUnit: items.defaultUnit,
      })
      .from(items)
      .where(and(eq(items.householdId, context.household.id), isNull(items.deletedAt)))
      .orderBy(items.name),
  ]);

  return {
    context,
    shoppingItems,
    selectableItems,
    canManageShopping: can(context.role, "shopping:manage"),
  };
}

export const NOTIFICATION_FILTERS = ["all", "unread", "read"] as const;

export type NotificationFilter = (typeof NOTIFICATION_FILTERS)[number];

export type NotificationListSearchParams = {
  filter?: string | string[] | null;
};

export type NotificationRelatedTarget = {
  href: string;
  label: string;
};

export type NotificationRelatedLookup = {
  itemIds: ReadonlySet<string>;
  stockLotItemIds: ReadonlyMap<string, string>;
  catIds: ReadonlySet<string>;
  healthEventCatIds: ReadonlyMap<string, string>;
};

type NotificationReadState = {
  readAt: Date | string | null;
};

type NotificationRelatedSource = {
  relatedEntityType: string | null;
  relatedEntityId: string | null;
};

export function normalizeNotificationFilter(
  searchParams?: NotificationListSearchParams,
): NotificationFilter {
  const requestedFilter = Array.isArray(searchParams?.filter)
    ? searchParams.filter[0]
    : searchParams?.filter;

  return NOTIFICATION_FILTERS.includes(requestedFilter as NotificationFilter)
    ? (requestedFilter as NotificationFilter)
    : "all";
}

export function filterNotificationsByReadState<T extends NotificationReadState>(
  notificationRows: T[],
  filter: NotificationFilter,
) {
  if (filter === "unread") return notificationRows.filter((notification) => !notification.readAt);
  if (filter === "read") return notificationRows.filter((notification) => notification.readAt);
  return notificationRows;
}

export function getNotificationRelatedTarget(
  notification: NotificationRelatedSource,
  lookup: NotificationRelatedLookup,
): NotificationRelatedTarget | null {
  const entityId = notification.relatedEntityId;
  if (!entityId) return null;

  if (notification.relatedEntityType === "item" && lookup.itemIds.has(entityId)) {
    return { href: `/app/items/${entityId}`, label: "查看物品" };
  }

  if (notification.relatedEntityType === "stock_lot") {
    const itemId = lookup.stockLotItemIds.get(entityId);
    return itemId ? { href: `/app/items/${itemId}`, label: "查看相关物品" } : null;
  }

  if (notification.relatedEntityType === "cat" && lookup.catIds.has(entityId)) {
    return { href: `/app/cats/${entityId}`, label: "查看猫咪" };
  }

  if (notification.relatedEntityType === "health_event") {
    const catId = lookup.healthEventCatIds.get(entityId);
    return catId ? { href: `/app/cats/${catId}`, label: "查看健康记录" } : null;
  }

  return null;
}

export async function getNotificationsPageData(searchParams?: NotificationListSearchParams) {
  const context = await requireUserContext();
  const filter = normalizeNotificationFilter(searchParams);
  const householdNotifications = await db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.householdId, context.household.id),
        or(eq(notifications.userId, context.user.id), isNull(notifications.userId)),
      ),
    )
    .orderBy(desc(notifications.createdAt));

  const relatedLookup = await getNotificationRelatedLookup(context.household.id, householdNotifications);
  const notificationsWithTargets = householdNotifications.map((notification) => ({
    ...notification,
    relatedTarget: getNotificationRelatedTarget(notification, relatedLookup),
  }));
  const filteredNotifications = filterNotificationsByReadState(notificationsWithTargets, filter);

  return {
    context,
    notifications: filteredNotifications,
    notificationCounts: {
      all: householdNotifications.length,
      unread: householdNotifications.filter((notification) => !notification.readAt).length,
      read: householdNotifications.filter((notification) => notification.readAt).length,
    },
    filter,
    canReadNotifications: can(context.role, "notifications:read"),
  };
}

async function getNotificationRelatedLookup(
  householdId: string,
  notificationRows: NotificationRelatedSource[],
): Promise<NotificationRelatedLookup> {
  const itemRelatedIds = uniqueValidEntityIds(notificationRows, "item");
  const stockLotRelatedIds = uniqueValidEntityIds(notificationRows, "stock_lot");
  const catRelatedIds = uniqueValidEntityIds(notificationRows, "cat");
  const healthEventRelatedIds = uniqueValidEntityIds(notificationRows, "health_event");

  const [itemRows, stockLotRows, catRows, healthEventRows] = await Promise.all([
    itemRelatedIds.length > 0
      ? db
          .select({ id: items.id })
          .from(items)
          .where(
            and(
              eq(items.householdId, householdId),
              inArray(items.id, itemRelatedIds),
              isNull(items.deletedAt),
            ),
          )
      : Promise.resolve([]),
    stockLotRelatedIds.length > 0
      ? db
          .select({ id: stockLots.id, itemId: stockLots.itemId })
          .from(stockLots)
          .innerJoin(
            items,
            and(
              eq(stockLots.itemId, items.id),
              eq(items.householdId, householdId),
              isNull(items.deletedAt),
            ),
          )
          .where(
            and(
              eq(stockLots.householdId, householdId),
              inArray(stockLots.id, stockLotRelatedIds),
            ),
          )
      : Promise.resolve([]),
    catRelatedIds.length > 0
      ? db
          .select({ id: cats.id })
          .from(cats)
          .where(and(eq(cats.householdId, householdId), inArray(cats.id, catRelatedIds), isNull(cats.deletedAt)))
      : Promise.resolve([]),
    healthEventRelatedIds.length > 0
      ? db
          .select({ id: healthEvents.id, catId: healthEvents.catId })
          .from(healthEvents)
          .innerJoin(
            cats,
            and(
              eq(healthEvents.catId, cats.id),
              eq(cats.householdId, householdId),
              isNull(cats.deletedAt),
            ),
          )
          .where(
            and(
              eq(healthEvents.householdId, householdId),
              inArray(healthEvents.id, healthEventRelatedIds),
              isNull(healthEvents.deletedAt),
            ),
          )
      : Promise.resolve([]),
  ]);

  return {
    itemIds: new Set(itemRows.map((item) => item.id)),
    stockLotItemIds: new Map(stockLotRows.map((lot) => [lot.id, lot.itemId])),
    catIds: new Set(catRows.map((cat) => cat.id)),
    healthEventCatIds: new Map(healthEventRows.map((event) => [event.id, event.catId])),
  };
}

function uniqueValidEntityIds(notificationRows: NotificationRelatedSource[], entityType: string) {
  return Array.from(
    new Set(
      notificationRows
        .filter(
          (notification) =>
            notification.relatedEntityType === entityType &&
            notification.relatedEntityId &&
            isUuid(notification.relatedEntityId),
        )
        .map((notification) => notification.relatedEntityId as string),
    ),
  );
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
