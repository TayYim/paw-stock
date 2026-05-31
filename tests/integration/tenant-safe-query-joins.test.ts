import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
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
  householdA: "00000000-0000-4000-8000-000000000001",
  householdB: "00000000-0000-4000-8000-000000000002",
  userA: "user-a",
  householdBOwner: "owner-household-b",
  categoryA: "00000000-0000-4000-8000-000000000101",
  categoryB: "00000000-0000-4000-8000-000000000102",
  itemA: "00000000-0000-4000-8000-000000000201",
  itemB: "00000000-0000-4000-8000-000000000202",
  catA: "00000000-0000-4000-8000-000000000301",
  catB: "00000000-0000-4000-8000-000000000302",
  movementA: "00000000-0000-4000-8000-000000000401",
  lotB: "00000000-0000-4000-8000-000000000501",
  healthA: "00000000-0000-4000-8000-000000000601",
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

import { getDashboardData } from "@/server/queries/dashboard";

let pg: PGlite;

describe("tenant-safe query joins", () => {
  beforeEach(async () => {
    pg = new PGlite();
    mocks.state.db = drizzle(pg, { schema });

    for (const statement of migrationStatements()) {
      await pg.exec(statement);
    }

    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.userA },
      household: {
        id: ids.householdA,
        timezone: "UTC",
        expirationWarningDays: 30,
      },
      role: "member",
    });

    await seedCrossHouseholdJoinData(mocks.state.db);
  });

  afterEach(async () => {
    vi.clearAllMocks();
    await pg.close();
  });

  it("does not use joined inventory or cat rows from another household on the dashboard", async () => {
    const dashboard = await getDashboardData();

    expect(dashboard.movements).toEqual([]);
    expect(dashboard.healthEvents).toEqual([]);
    expect(dashboard.lowStockCount).toBe(1);
  });
});

function migrationStatements() {
  return migrationSql
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function seedCrossHouseholdJoinData(db: ReturnType<typeof drizzle<typeof schema>>) {
  await db.transaction(async (tx) => {
    await tx.insert(user).values([
      {
        id: ids.userA,
        name: "Owner",
        email: "owner@example.test",
      },
      {
        id: ids.householdBOwner,
        name: "Household B Owner",
        email: "household-b-owner@example.test",
      },
    ]);
    await tx.insert(households).values([
      { id: ids.householdA, name: "Household A" },
      { id: ids.householdB, name: "Household B" },
    ]);
    await tx.insert(householdMembers).values([
      {
        householdId: ids.householdA,
        userId: ids.userA,
        role: "owner",
      },
      {
        householdId: ids.householdB,
        userId: ids.householdBOwner,
        role: "owner",
      },
    ]);
  });

  await db.insert(itemCategories).values([
    { id: ids.categoryA, householdId: ids.householdA, name: "A Category" },
    { id: ids.categoryB, householdId: ids.householdB, name: "B Category" },
  ]);

  await db.insert(items).values([
    {
      id: ids.itemA,
      householdId: ids.householdA,
      categoryId: ids.categoryA,
      name: "A Item",
      defaultUnit: "can",
      lowStockThreshold: "1",
    },
    {
      id: ids.itemB,
      householdId: ids.householdB,
      categoryId: ids.categoryB,
      name: "B Item",
      defaultUnit: "can",
    },
  ]);

  await db.insert(cats).values([
    { id: ids.catA, householdId: ids.householdA, name: "A Cat" },
    { id: ids.catB, householdId: ids.householdB, name: "B Cat" },
  ]);

  await expectDatabaseRejection(
    db.insert(stockMovements).values({
      id: ids.movementA,
      householdId: ids.householdA,
      itemId: ids.itemB,
      type: "consume",
      quantity: "1",
      unit: "can",
      actorUserId: ids.userA,
    }),
    /stock_movements_household_item_fk|23503/i,
  );

  await expectDatabaseRejection(
    db.insert(stockLots).values({
      id: ids.lotB,
      householdId: ids.householdB,
      itemId: ids.itemA,
      initialQuantity: "10",
      currentQuantity: "10",
      unit: "can",
      receivedDate: "2026-06-01",
    }),
    /stock_lots_household_item_fk|23503/i,
  );

  await expectDatabaseRejection(
    db.insert(healthEvents).values({
      id: ids.healthA,
      householdId: ids.householdA,
      catId: ids.catB,
      eventType: "other",
      occurredAt: new Date("2026-06-01T00:00:00Z"),
      title: "Cross tenant cat",
      description: "Should not join",
      createdByUserId: ids.userA,
    }),
    /health_events_household_cat_fk|23503/i,
  );
}

async function expectDatabaseRejection(promise: Promise<unknown>, pattern: RegExp) {
  try {
    await promise;
  } catch (error) {
    expect(databaseErrorDetails(error)).toMatch(pattern);
    return;
  }

  throw new Error("Expected database mutation to be rejected");
}

function databaseErrorDetails(error: unknown): string {
  if (!error || typeof error !== "object") return String(error);

  const details: string[] = [];
  if (error instanceof Error) {
    details.push(error.message);
  }

  const fields = error as Record<string, unknown>;
  for (const key of ["code", "constraint", "detail"]) {
    if (typeof fields[key] === "string") {
      details.push(fields[key]);
    }
  }

  if ("cause" in fields) {
    details.push(databaseErrorDetails(fields.cause));
  }

  return details.join("\n");
}
