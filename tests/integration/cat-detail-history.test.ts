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
  movement: "00000000-0000-4000-8000-000000000401",
  preference: "00000000-0000-4000-8000-000000000501",
  health: "00000000-0000-4000-8000-000000000601",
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

import { getCatDetailPageData } from "@/server/queries/cats";

let pg: PGlite;

describe("cat detail history", () => {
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

    await seedDeletedCatHistory(mocks.state.db);
  });

  afterEach(async () => {
    vi.clearAllMocks();
    await pg.close();
  });

  it("keeps soft-deleted cat history visible but read-only", async () => {
    const detail = await getCatDetailPageData(ids.cat);

    expect(detail.cat).toMatchObject({
      id: ids.cat,
      name: "Archived Cat",
    });
    expect(detail.cat?.deletedAt).toBeInstanceOf(Date);
    expect(detail.preferences.map((preference) => preference.id)).toEqual([ids.preference]);
    expect(detail.healthEvents.map((event) => event.id)).toEqual([ids.health]);
    expect(detail.movements.map((movement) => movement.id)).toEqual([ids.movement]);
    expect(detail.canUpdate).toBe(false);
    expect(detail.canDelete).toBe(false);
    expect(detail.canManagePreferences).toBe(false);
    expect(detail.canCreateHealth).toBe(false);
  });
});

function migrationStatements() {
  return migrationSql
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function seedDeletedCatHistory(db: ReturnType<typeof drizzle<typeof schema>>) {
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
    name: "Archived Cat Food",
    defaultUnit: "can",
  });
  await db.insert(cats).values({
    id: ids.cat,
    householdId: ids.household,
    name: "Archived Cat",
    deletedAt: new Date("2026-06-01T00:00:00Z"),
  });
  await db.insert(catItemPreferences).values({
    id: ids.preference,
    householdId: ids.household,
    catId: ids.cat,
    itemId: ids.item,
    rating: 5,
    preferenceLabel: "love",
  });
  await db.insert(stockMovements).values({
    id: ids.movement,
    householdId: ids.household,
    itemId: ids.item,
    type: "consume",
    quantity: "1",
    unit: "can",
    actorUserId: ids.user,
    catId: ids.cat,
    occurredAt: new Date("2026-06-01T01:00:00Z"),
  });
  await db.insert(healthEvents).values({
    id: ids.health,
    householdId: ids.household,
    catId: ids.cat,
    eventType: "vomit",
    severity: "low",
    occurredAt: new Date("2026-06-01T02:00:00Z"),
    relatedItemId: ids.item,
    title: "Archived health event",
    description: "History should remain visible.",
    createdByUserId: ids.user,
  });
}
