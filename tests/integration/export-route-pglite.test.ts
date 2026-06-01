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
  householdA: "00000000-0000-4000-8000-000000000001",
  householdB: "00000000-0000-4000-8000-000000000002",
  ownerA: "owner-a",
  ownerB: "owner-b",
  categoryA: "00000000-0000-4000-8000-000000000101",
  categoryB: "00000000-0000-4000-8000-000000000102",
  itemA: "00000000-0000-4000-8000-000000000201",
  itemB: "00000000-0000-4000-8000-000000000202",
  catA: "00000000-0000-4000-8000-000000000301",
  catB: "00000000-0000-4000-8000-000000000302",
  lotA: "00000000-0000-4000-8000-000000000401",
  lotB: "00000000-0000-4000-8000-000000000402",
  movementA: "00000000-0000-4000-8000-000000000501",
  movementB: "00000000-0000-4000-8000-000000000502",
  preferenceA: "00000000-0000-4000-8000-000000000601",
  preferenceB: "00000000-0000-4000-8000-000000000602",
  healthA: "00000000-0000-4000-8000-000000000701",
  healthB: "00000000-0000-4000-8000-000000000702",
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
    getUserContext: vi.fn(),
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));
vi.mock("@/lib/session", () => ({ getUserContext: mocks.getUserContext }));

import { GET } from "@/app/api/export/route";

let pg: PGlite;

describe("export API route with a real database", () => {
  beforeEach(async () => {
    pg = new PGlite();
    mocks.state.db = drizzle(pg, { schema });

    for (const statement of migrationStatements()) {
      await pg.exec(statement);
    }

    await seedTwoHouseholds(mocks.state.db);

    mocks.getUserContext.mockResolvedValue({
      user: { id: ids.ownerA },
      household: { id: ids.householdA },
      role: "owner",
    });
  });

  afterEach(async () => {
    vi.clearAllMocks();
    await pg.close();
  });

  it("exports JSON rows only for the active household", async () => {
    const response = await GET(request("format=json"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store, private");

    const exported = await response.json();
    expect(exported.cats).toHaveLength(1);
    expect(exported.items).toHaveLength(1);
    expect(exported.stock_lots).toHaveLength(1);
    expect(exported.stock_movements).toHaveLength(1);
    expect(exported.cat_item_preferences).toHaveLength(1);
    expect(exported.health_events).toHaveLength(1);
    expect(JSON.stringify(exported)).toContain("A Cat");
    expect(JSON.stringify(exported)).toContain("A Food");
    expect(JSON.stringify(exported)).not.toContain("B Cat");
    expect(JSON.stringify(exported)).not.toContain("B Food");
    expect(JSON.stringify(exported)).not.toContain(ids.householdB);
  });

  it("exports selected CSV table rows only for the active household as admin", async () => {
    mocks.getUserContext.mockResolvedValue({
      user: { id: ids.ownerA },
      household: { id: ids.householdA },
      role: "admin",
    });

    const response = await GET(request("format=csv&table=items"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/csv");
    expect(response.headers.get("Content-Disposition")).toContain("paw-stock-export-");

    const csv = await response.text();
    expect(csv).toContain("items");
    expect(csv).toContain("A Food");
    expect(csv).not.toContain("B Food");
    expect(csv).not.toContain(ids.householdB);
  });

  it("exports full CSV rows only for the active household across all supported tables", async () => {
    const response = await GET(request("format=csv"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/csv");

    const csv = await response.text();
    expect(csv).toContain("cats");
    expect(csv).toContain("items");
    expect(csv).toContain("stock_lots");
    expect(csv).toContain("stock_movements");
    expect(csv).toContain("cat_item_preferences");
    expect(csv).toContain("health_events");
    expect(csv).toContain("A Cat");
    expect(csv).toContain("A Food");
    expect(csv).toContain(ids.lotA);
    expect(csv).toContain(ids.movementA);
    expect(csv).toContain(ids.preferenceA);
    expect(csv).toContain("A Checkup");
    expect(csv).not.toContain("B Cat");
    expect(csv).not.toContain("B Food");
    expect(csv).not.toContain(ids.lotB);
    expect(csv).not.toContain(ids.movementB);
    expect(csv).not.toContain(ids.preferenceB);
    expect(csv).not.toContain("B Checkup");
    expect(csv).not.toContain(ids.householdB);
  });
});

function migrationStatements() {
  return migrationSql
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function seedTwoHouseholds(db: ReturnType<typeof drizzle<typeof schema>>) {
  await db.transaction(async (tx) => {
    await tx.insert(user).values([
      { id: ids.ownerA, name: "Owner A", email: "owner-a@example.test" },
      { id: ids.ownerB, name: "Owner B", email: "owner-b@example.test" },
    ]);
    await tx.insert(households).values([
      { id: ids.householdA, name: "Household A" },
      { id: ids.householdB, name: "Household B" },
    ]);
    await tx.insert(householdMembers).values([
      { householdId: ids.householdA, userId: ids.ownerA, role: "owner" },
      { householdId: ids.householdB, userId: ids.ownerB, role: "owner" },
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
      name: "A Food",
      defaultUnit: "can",
    },
    {
      id: ids.itemB,
      householdId: ids.householdB,
      categoryId: ids.categoryB,
      name: "B Food",
      defaultUnit: "can",
    },
  ]);
  await db.insert(cats).values([
    { id: ids.catA, householdId: ids.householdA, name: "A Cat" },
    { id: ids.catB, householdId: ids.householdB, name: "B Cat" },
  ]);
  await db.insert(stockLots).values([
    {
      id: ids.lotA,
      householdId: ids.householdA,
      itemId: ids.itemA,
      initialQuantity: "4",
      currentQuantity: "2",
      unit: "can",
      receivedDate: "2026-06-01",
    },
    {
      id: ids.lotB,
      householdId: ids.householdB,
      itemId: ids.itemB,
      initialQuantity: "6",
      currentQuantity: "3",
      unit: "can",
      receivedDate: "2026-06-01",
    },
  ]);
  await db.insert(stockMovements).values([
    {
      id: ids.movementA,
      householdId: ids.householdA,
      itemId: ids.itemA,
      stockLotId: ids.lotA,
      type: "inbound",
      quantity: "4",
      unit: "can",
      actorUserId: ids.ownerA,
    },
    {
      id: ids.movementB,
      householdId: ids.householdB,
      itemId: ids.itemB,
      stockLotId: ids.lotB,
      type: "inbound",
      quantity: "6",
      unit: "can",
      actorUserId: ids.ownerB,
    },
  ]);
  await db.insert(catItemPreferences).values([
    {
      id: ids.preferenceA,
      householdId: ids.householdA,
      catId: ids.catA,
      itemId: ids.itemA,
      rating: 5,
    },
    {
      id: ids.preferenceB,
      householdId: ids.householdB,
      catId: ids.catB,
      itemId: ids.itemB,
      rating: 2,
    },
  ]);
  await db.insert(healthEvents).values([
    {
      id: ids.healthA,
      householdId: ids.householdA,
      catId: ids.catA,
      eventType: "other",
      occurredAt: new Date("2026-06-01T00:00:00.000Z"),
      relatedItemId: ids.itemA,
      title: "A Checkup",
      description: "A household health event",
      createdByUserId: ids.ownerA,
    },
    {
      id: ids.healthB,
      householdId: ids.householdB,
      catId: ids.catB,
      eventType: "other",
      occurredAt: new Date("2026-06-01T00:00:00.000Z"),
      relatedItemId: ids.itemB,
      title: "B Checkup",
      description: "B household health event",
      createdByUserId: ids.ownerB,
    },
  ]);
}

function request(search: string) {
  return {
    nextUrl: new URL(`http://localhost/api/export?${search}`),
  } as Parameters<typeof GET>[0];
}
