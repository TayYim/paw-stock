import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  catItemPreferences,
  cats,
  healthEvents,
  householdMembers,
  households,
  itemCategories,
  items,
  stockLots,
  stockMovements,
  user,
} from "@/db/schema";
import * as schema from "@/db/schema";

const migrationSql = readFileSync(
  new URL("../../src/db/migrations/0000_youthful_storm.sql", import.meta.url),
  "utf8",
);

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  user: "user-a",
  category: "00000000-0000-4000-8000-000000000101",
  item: "00000000-0000-4000-8000-000000000201",
  cat: "00000000-0000-4000-8000-000000000301",
  lot: "00000000-0000-4000-8000-000000000401",
  movement: "00000000-0000-4000-8000-000000000501",
  preference: "00000000-0000-4000-8000-000000000601",
  health: "00000000-0000-4000-8000-000000000701",
};

const mocks = vi.hoisted(() => {
  const state: {
    db?: ReturnType<typeof drizzle<typeof schema>>;
  } = {};

  return {
    state,
    db: new Proxy(
      {},
      {
        get(_target, property) {
          const currentDb = state.db as unknown as Record<PropertyKey, unknown> | undefined;
          return currentDb?.[property];
        },
      },
    ),
    requireUserContext: vi.fn(),
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));
vi.mock("@/lib/session", () => ({ requireUserContext: mocks.requireUserContext }));

import { getItemDetailPageData } from "@/server/queries/inventory";

let pg: PGlite;

describe("item detail history", () => {
  beforeEach(async () => {
    pg = new PGlite();
    mocks.state.db = drizzle(pg, { schema });

    for (const statement of migrationStatements()) {
      await pg.exec(statement);
    }

    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: {
        id: ids.household,
        timezone: "UTC",
        expirationWarningDays: 30,
      },
      role: "owner",
    });

    await seedDeletedItemHistory(mocks.state.db);
  });

  afterEach(async () => {
    vi.clearAllMocks();
    await pg.close();
  });

  it("keeps soft-deleted item history visible but read-only", async () => {
    const detail = await getItemDetailPageData(ids.item);

    expect(detail.item).toMatchObject({
      id: ids.item,
      name: "Soft Deleted Food",
      deletedAt: expect.any(Date),
    });
    expect(detail.item?.lots.map((lot) => lot.id)).toEqual([ids.lot]);
    expect(detail.item?.movements.map((movement) => movement.id)).toEqual([ids.movement]);
    expect(detail.item?.preferences.map((preference) => preference.id)).toEqual([ids.preference]);
    expect(detail.item?.healthEvents.map((event) => event.id)).toEqual([ids.health]);
    expect(detail.permissions).toEqual({
      canInbound: false,
      canConsume: false,
      canAdjust: false,
      canDiscard: false,
      canManageItems: false,
      canManageShopping: false,
      isViewer: false,
    });
  });
});

function migrationStatements() {
  return migrationSql
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function seedDeletedItemHistory(db: ReturnType<typeof drizzle<typeof schema>>) {
  await db.transaction(async (tx) => {
    await tx.insert(user).values({
      id: ids.user,
      name: "Owner",
      email: "owner@example.test",
    });
    await tx.insert(households).values({ id: ids.household, name: "Household" });
    await tx.insert(householdMembers).values({
      householdId: ids.household,
      userId: ids.user,
      role: "owner",
    });
  });
  await db.insert(itemCategories).values({
    id: ids.category,
    householdId: ids.household,
    name: "Food",
  });
  await db.insert(items).values({
    id: ids.item,
    householdId: ids.household,
    categoryId: ids.category,
    name: "Soft Deleted Food",
    defaultUnit: "can",
    deletedAt: new Date("2026-06-01T00:00:00Z"),
  });
  await db.insert(cats).values({
    id: ids.cat,
    householdId: ids.household,
    name: "History Cat",
  });
  await db.insert(stockLots).values({
    id: ids.lot,
    householdId: ids.household,
    itemId: ids.item,
    initialQuantity: "4",
    currentQuantity: "2",
    unit: "can",
    receivedDate: "2026-05-01",
    expirationDate: "2026-07-01",
  });
  await db.insert(stockMovements).values({
    id: ids.movement,
    householdId: ids.household,
    itemId: ids.item,
    stockLotId: ids.lot,
    type: "consume",
    quantity: "2",
    unit: "can",
    actorUserId: ids.user,
    catId: ids.cat,
    occurredAt: new Date("2026-06-01T01:00:00Z"),
  });
  await db.insert(catItemPreferences).values({
    id: ids.preference,
    householdId: ids.household,
    catId: ids.cat,
    itemId: ids.item,
    rating: 4,
    preferenceLabel: "like",
  });
  await db.insert(healthEvents).values({
    id: ids.health,
    householdId: ids.household,
    catId: ids.cat,
    eventType: "vomit",
    severity: "low",
    occurredAt: new Date("2026-06-01T02:00:00Z"),
    relatedItemId: ids.item,
    title: "Soft-deleted item health event",
    description: "History should remain visible.",
    createdByUserId: ids.user,
  });
}
