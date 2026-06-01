import { and, desc, eq, isNull, or } from "drizzle-orm";

import { db } from "@/db/client";
import {
  catItemPreferences,
  cats,
  customFieldDefinitions,
  healthEvents,
  items,
  stockMovements,
} from "@/db/schema";
import { can } from "@/lib/permissions";
import { requireUserContext } from "@/lib/session";

export type CatListSearchParams = {
  q?: string | string[] | null;
};

export type CatListFilters = {
  q: string;
};

export type CatLatestHealthEvent = {
  id: string;
  catId: string;
  eventType: string;
  severity: "low" | "medium" | "high" | null;
  occurredAt: Date;
  title: string;
  description: string;
  treatment: string | null;
};

export type CatListItem = {
  id: string;
  name: string;
  photoPath: string | null;
  birthDate: string | null;
  sex: "unknown" | "male" | "female" | null;
  neutered: boolean | null;
  weightKg: string | null;
  currentStatus: "normal" | "watch" | "sick" | "recovering" | "other" | null;
  medicalSummary: string | null;
  notes: string | null;
  customFields: Record<string, unknown>;
  latestHealthEvent: CatLatestHealthEvent | null;
};

type PreferenceForGrouping = {
  preferenceLabel: string | null;
  suspectedProblem: boolean;
};

export function normalizeCatListFilters(searchParams?: CatListSearchParams): CatListFilters {
  return {
    q: firstSearchParam(searchParams?.q)?.trim() ?? "",
  };
}

export function filterCatListItems(catsToFilter: CatListItem[], searchParams?: CatListSearchParams) {
  const filters = normalizeCatListFilters(searchParams);
  const query = filters.q.toLowerCase();

  if (!query) return catsToFilter;

  return catsToFilter.filter((cat) => getCatSearchText(cat).includes(query));
}

export function groupCatPreferenceSections<T extends PreferenceForGrouping>(preferences: T[]) {
  const groups: {
    problem: T[];
    liked: T[];
    disliked: T[];
    other: T[];
  } = {
    problem: [],
    liked: [],
    disliked: [],
    other: [],
  };

  for (const preference of preferences) {
    if (preference.suspectedProblem) {
      groups.problem.push(preference);
    } else if (preference.preferenceLabel === "love" || preference.preferenceLabel === "like") {
      groups.liked.push(preference);
    } else if (preference.preferenceLabel === "dislike" || preference.preferenceLabel === "refuse") {
      groups.disliked.push(preference);
    } else {
      groups.other.push(preference);
    }
  }

  return groups;
}

export async function getCatsPageData(searchParams?: CatListSearchParams) {
  const context = await requireUserContext();
  const filters = normalizeCatListFilters(searchParams);
  const [householdCats, recentHealthEvents] = await Promise.all([
    db
      .select({
        id: cats.id,
        name: cats.name,
        photoPath: cats.photoPath,
        birthDate: cats.birthDate,
        sex: cats.sex,
        neutered: cats.neutered,
        weightKg: cats.weightKg,
        currentStatus: cats.currentStatus,
        medicalSummary: cats.medicalSummary,
        notes: cats.notes,
        customFields: cats.customFields,
      })
      .from(cats)
      .where(and(eq(cats.householdId, context.household.id), isNull(cats.deletedAt)))
      .orderBy(cats.name),
    db
      .select({
        id: healthEvents.id,
        catId: healthEvents.catId,
        eventType: healthEvents.eventType,
        severity: healthEvents.severity,
        occurredAt: healthEvents.occurredAt,
        title: healthEvents.title,
        description: healthEvents.description,
        treatment: healthEvents.treatment,
      })
      .from(healthEvents)
      .where(and(eq(healthEvents.householdId, context.household.id), isNull(healthEvents.deletedAt)))
      .orderBy(desc(healthEvents.occurredAt)),
  ]);
  const latestHealthByCatId = new Map<string, CatLatestHealthEvent>();
  for (const event of recentHealthEvents) {
    if (!latestHealthByCatId.has(event.catId)) {
      latestHealthByCatId.set(event.catId, event);
    }
  }
  const catItems: CatListItem[] = householdCats.map((cat) => ({
    ...cat,
    customFields: cat.customFields ?? {},
    latestHealthEvent: latestHealthByCatId.get(cat.id) ?? null,
  }));

  return {
    context,
    cats: filterCatListItems(catItems, filters),
    filters,
    canCreate: can(context.role, "cats:create"),
  };
}

export async function getCatFormPageData(catId?: string) {
  const context = await requireUserContext();
  const [cat, customFields] = await Promise.all([
    catId && isUuid(catId)
      ? db
          .select()
          .from(cats)
          .where(
            and(
              eq(cats.id, catId),
              eq(cats.householdId, context.household.id),
              isNull(cats.deletedAt),
            ),
          )
          .limit(1)
      : Promise.resolve([]),
    getCustomFields(context.household.id, "cat"),
  ]);

  return {
    context,
    cat: cat[0] ?? null,
    customFields,
    canCreate: can(context.role, "cats:create"),
    canUpdate: can(context.role, "cats:update"),
  };
}

export async function getCatDetailPageData(catId: string) {
  const context = await requireUserContext();
  if (!isUuid(catId)) {
    return {
      context,
      cat: null,
      preferences: [],
      healthEvents: [],
      movements: [],
      customFields: [],
      healthCustomFields: [],
      canUpdate: can(context.role, "cats:update"),
      canDelete: can(context.role, "cats:delete"),
      canManagePreferences: can(context.role, "preferences:upsert"),
      canManageHealth: can(context.role, "health:update"),
      canCreateHealth: can(context.role, "health:create"),
    };
  }

  const [cat] = await db
    .select()
    .from(cats)
    .where(and(eq(cats.id, catId), eq(cats.householdId, context.household.id)))
    .limit(1);

  if (!cat) {
    return {
      context,
      cat: null,
      preferences: [],
      healthEvents: [],
      movements: [],
      customFields: [],
      healthCustomFields: [],
      canUpdate: can(context.role, "cats:update"),
      canDelete: can(context.role, "cats:delete"),
      canManagePreferences: can(context.role, "preferences:upsert"),
      canManageHealth: can(context.role, "health:update"),
      canCreateHealth: can(context.role, "health:create"),
    };
  }

  const [preferences, events, movements, customFields, healthCustomFields] = await Promise.all([
    db
      .select({
        id: catItemPreferences.id,
        itemId: catItemPreferences.itemId,
        itemName: items.name,
        brand: items.brand,
        rating: catItemPreferences.rating,
        preferenceLabel: catItemPreferences.preferenceLabel,
        reactionTags: catItemPreferences.reactionTags,
        suspectedProblem: catItemPreferences.suspectedProblem,
        notes: catItemPreferences.notes,
        lastObservedAt: catItemPreferences.lastObservedAt,
        updatedAt: catItemPreferences.updatedAt,
      })
      .from(catItemPreferences)
      .innerJoin(
        items,
        and(eq(catItemPreferences.itemId, items.id), eq(items.householdId, context.household.id)),
      )
      .where(
        and(
          eq(catItemPreferences.householdId, context.household.id),
          eq(catItemPreferences.catId, catId),
        ),
      )
      .orderBy(desc(catItemPreferences.updatedAt)),
    db
      .select({
        id: healthEvents.id,
        eventType: healthEvents.eventType,
        severity: healthEvents.severity,
        occurredAt: healthEvents.occurredAt,
        relatedItemId: healthEvents.relatedItemId,
        relatedItemName: items.name,
        title: healthEvents.title,
        description: healthEvents.description,
        treatment: healthEvents.treatment,
        vetVisited: healthEvents.vetVisited,
        customFields: healthEvents.customFields,
        updatedAt: healthEvents.updatedAt,
      })
      .from(healthEvents)
      .leftJoin(
        items,
        and(eq(healthEvents.relatedItemId, items.id), eq(items.householdId, context.household.id)),
      )
      .where(
        and(
          eq(healthEvents.householdId, context.household.id),
          eq(healthEvents.catId, catId),
          isNull(healthEvents.deletedAt),
        ),
      )
      .orderBy(desc(healthEvents.occurredAt)),
    db
      .select({
        id: stockMovements.id,
        itemId: stockMovements.itemId,
        itemName: items.name,
        quantity: stockMovements.quantity,
        unit: stockMovements.unit,
        occurredAt: stockMovements.occurredAt,
        note: stockMovements.note,
      })
      .from(stockMovements)
      .innerJoin(
        items,
        and(eq(stockMovements.itemId, items.id), eq(items.householdId, context.household.id)),
      )
      .where(
        and(
          eq(stockMovements.householdId, context.household.id),
          eq(stockMovements.catId, catId),
          eq(stockMovements.type, "consume"),
        ),
      )
      .orderBy(desc(stockMovements.occurredAt))
      .limit(10),
    getCustomFields(context.household.id, "cat"),
    getCustomFields(context.household.id, "health_event"),
  ]);
  const catIsDeleted = cat.deletedAt !== null;

  return {
    context,
    cat,
    preferences,
    healthEvents: events,
    movements,
    customFields,
    healthCustomFields,
    canUpdate: !catIsDeleted && can(context.role, "cats:update"),
    canDelete: !catIsDeleted && can(context.role, "cats:delete"),
    canManagePreferences: !catIsDeleted && can(context.role, "preferences:upsert"),
    canManageHealth: !catIsDeleted && can(context.role, "health:update"),
    canCreateHealth: !catIsDeleted && can(context.role, "health:create"),
  };
}

export async function getPreferenceFormPageData() {
  const context = await requireUserContext();
  const [householdCats, householdItems] = await Promise.all([
    db
      .select({ id: cats.id, name: cats.name })
      .from(cats)
      .where(and(eq(cats.householdId, context.household.id), isNull(cats.deletedAt)))
      .orderBy(cats.name),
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
    cats: householdCats,
    items: householdItems,
    canManagePreferences: can(context.role, "preferences:upsert"),
  };
}

export async function getHealthEventCreatePageData() {
  const context = await requireUserContext();
  const [householdCats, householdItems, movements, customFields] = await Promise.all([
    db
      .select({ id: cats.id, name: cats.name })
      .from(cats)
      .where(and(eq(cats.householdId, context.household.id), isNull(cats.deletedAt)))
      .orderBy(cats.name),
    db
      .select({ id: items.id, name: items.name, brand: items.brand })
      .from(items)
      .where(and(eq(items.householdId, context.household.id), isNull(items.deletedAt)))
      .orderBy(items.name),
    db
      .select({
        id: stockMovements.id,
        itemName: items.name,
        type: stockMovements.type,
        quantity: stockMovements.quantity,
        unit: stockMovements.unit,
        occurredAt: stockMovements.occurredAt,
      })
      .from(stockMovements)
      .innerJoin(
        items,
        and(eq(stockMovements.itemId, items.id), eq(items.householdId, context.household.id)),
      )
      .where(and(eq(stockMovements.householdId, context.household.id), eq(stockMovements.type, "consume")))
      .orderBy(desc(stockMovements.occurredAt))
      .limit(30),
    getCustomFields(context.household.id, "health_event"),
  ]);

  return {
    context,
    cats: householdCats,
    items: householdItems,
    movements,
    customFields,
    canCreateHealth: can(context.role, "health:create"),
  };
}

export async function getHealthEventEditPageData(healthEventId: string) {
  const context = await requireUserContext();
  if (!isUuid(healthEventId)) {
    return {
      context,
      event: null,
      items: [],
      movements: [],
      customFields: [],
      canUpdateHealth: can(context.role, "health:update"),
    };
  }

  const [event] = await db
    .select({
      id: healthEvents.id,
      catId: healthEvents.catId,
      catName: cats.name,
      eventType: healthEvents.eventType,
      severity: healthEvents.severity,
      occurredAt: healthEvents.occurredAt,
      relatedItemId: healthEvents.relatedItemId,
      relatedStockMovementId: healthEvents.relatedStockMovementId,
      relatedItemName: items.name,
      title: healthEvents.title,
      description: healthEvents.description,
      treatment: healthEvents.treatment,
      vetVisited: healthEvents.vetVisited,
      customFields: healthEvents.customFields,
    })
    .from(healthEvents)
    .innerJoin(
      cats,
      and(eq(healthEvents.catId, cats.id), eq(cats.householdId, context.household.id)),
    )
    .leftJoin(
      items,
      and(eq(healthEvents.relatedItemId, items.id), eq(items.householdId, context.household.id)),
    )
    .where(
      and(
        eq(healthEvents.id, healthEventId),
        eq(healthEvents.householdId, context.household.id),
        isNull(healthEvents.deletedAt),
      ),
    )
    .limit(1);

  if (!event) {
    return {
      context,
      event: null,
      items: [],
      movements: [],
      customFields: [],
      canUpdateHealth: can(context.role, "health:update"),
    };
  }

  const itemVisibility = event.relatedItemId
    ? or(isNull(items.deletedAt), eq(items.id, event.relatedItemId))
    : isNull(items.deletedAt);
  const movementColumns = {
    id: stockMovements.id,
    itemName: items.name,
    type: stockMovements.type,
    quantity: stockMovements.quantity,
    unit: stockMovements.unit,
    occurredAt: stockMovements.occurredAt,
  };

  const [householdItems, recentMovements, selectedMovement, customFields] = await Promise.all([
    db
      .select({ id: items.id, name: items.name, brand: items.brand })
      .from(items)
      .where(and(eq(items.householdId, context.household.id), itemVisibility))
      .orderBy(items.name),
    db
      .select(movementColumns)
      .from(stockMovements)
      .innerJoin(
        items,
        and(eq(stockMovements.itemId, items.id), eq(items.householdId, context.household.id)),
      )
      .where(and(eq(stockMovements.householdId, context.household.id), eq(stockMovements.type, "consume")))
      .orderBy(desc(stockMovements.occurredAt))
      .limit(30),
    event.relatedStockMovementId
      ? db
          .select(movementColumns)
          .from(stockMovements)
          .innerJoin(
            items,
            and(eq(stockMovements.itemId, items.id), eq(items.householdId, context.household.id)),
          )
          .where(
            and(
              eq(stockMovements.householdId, context.household.id),
              eq(stockMovements.id, event.relatedStockMovementId),
              eq(stockMovements.type, "consume"),
            ),
          )
          .limit(1)
      : Promise.resolve([]),
    getCustomFields(context.household.id, "health_event"),
  ]);
  const selectedMovementIds = new Set(selectedMovement.map((movement) => movement.id));

  return {
    context,
    event,
    items: householdItems,
    movements: [
      ...selectedMovement,
      ...recentMovements.filter((movement) => !selectedMovementIds.has(movement.id)),
    ],
    customFields,
    canUpdateHealth: can(context.role, "health:update"),
  };
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function firstSearchParam(value: string | string[] | null | undefined) {
  if (Array.isArray(value)) return value[0];
  return value ?? undefined;
}

function getCatSearchText(cat: CatListItem) {
  return [
    cat.name,
    cat.sex,
    cat.currentStatus,
    cat.medicalSummary,
    cat.notes,
    ...customFieldSearchValues(cat.customFields),
    cat.latestHealthEvent?.eventType,
    cat.latestHealthEvent?.severity,
    cat.latestHealthEvent?.title,
    cat.latestHealthEvent?.description,
    cat.latestHealthEvent?.treatment,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function customFieldSearchValues(values: Record<string, unknown>) {
  return Object.values(values).flatMap(stringifySearchValue);
}

function stringifySearchValue(value: unknown): string[] {
  if (value === null || value === undefined) return [];
  if (value instanceof Date) return [value.toISOString()];
  if (Array.isArray(value)) return value.flatMap(stringifySearchValue);
  if (typeof value === "object") return Object.values(value).flatMap(stringifySearchValue);
  return [String(value)];
}

async function getCustomFields(
  householdId: string,
  entityType: "cat" | "health_event",
) {
  return db
    .select({
      id: customFieldDefinitions.id,
      key: customFieldDefinitions.key,
      label: customFieldDefinitions.label,
      fieldType: customFieldDefinitions.fieldType,
      options: customFieldDefinitions.options,
      required: customFieldDefinitions.required,
      active: customFieldDefinitions.active,
      sortOrder: customFieldDefinitions.sortOrder,
    })
    .from(customFieldDefinitions)
    .where(
      and(
        eq(customFieldDefinitions.householdId, householdId),
        eq(customFieldDefinitions.entityType, entityType),
        eq(customFieldDefinitions.active, true),
      ),
    )
    .orderBy(customFieldDefinitions.sortOrder, customFieldDefinitions.label);
}
