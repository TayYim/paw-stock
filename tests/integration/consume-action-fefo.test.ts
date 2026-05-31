import { PGlite } from "@electric-sql/pglite";
import Decimal from "decimal.js";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  cats,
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
  earlyLot: "00000000-0000-4000-8000-000000000401",
  secondLot: "00000000-0000-4000-8000-000000000402",
  laterLot: "00000000-0000-4000-8000-000000000403",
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
    redirect: vi.fn((url: string) => {
      throw new Error(`REDIRECT:${url}`);
    }),
    revalidatePath: vi.fn(),
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));
vi.mock("@/lib/session", () => ({ requireUserContext: mocks.requireUserContext }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import { consumeAction } from "@/server/actions/inventory";

let pg: PGlite;

describe("consumeAction FEFO behavior", () => {
  beforeEach(async () => {
    pg = new PGlite();
    mocks.state.db = drizzle(pg, { schema });

    for (const statement of migrationStatements()) {
      await pg.exec(statement);
    }

    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "member",
    });

    await seedInventory(mocks.state.db);
  });

  afterEach(async () => {
    vi.clearAllMocks();
    await pg.close();
  });

  it("deducts earliest-expiring lots first and writes one consume movement per affected lot", async () => {
    const formData = new FormData();
    formData.set("itemId", ids.item);
    formData.set("catId", ids.cat);
    formData.set("quantity", "5.5");
    formData.set("note", "晚餐");

    await expect(consumeAction(formData)).rejects.toThrow(
      "REDIRECT:/app/consume?success=%E6%B6%88%E8%80%97%E5%B7%B2%E8%AE%B0%E5%BD%95%EF%BC%8C%E5%BA%93%E5%AD%98%E5%B7%B2%E6%89%A3%E5%87%8F",
    );

    const lots = await mocks.state.db!
      .select({
        id: stockLots.id,
        currentQuantity: stockLots.currentQuantity,
        status: stockLots.status,
      })
      .from(stockLots);
    const lotsById = new Map(lots.map((lot) => [lot.id, lot]));

    expectDecimal(lotsById.get(ids.earlyLot)?.currentQuantity, "0");
    expect(lotsById.get(ids.earlyLot)?.status).toBe("depleted");
    expectDecimal(lotsById.get(ids.secondLot)?.currentQuantity, "1.5");
    expect(lotsById.get(ids.secondLot)?.status).toBe("active");
    expectDecimal(lotsById.get(ids.laterLot)?.currentQuantity, "10");
    expect(lotsById.get(ids.laterLot)?.status).toBe("active");

    const movements = await mocks.state.db!
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.type, "consume"));
    const movementsByLot = new Map(movements.map((movement) => [movement.stockLotId, movement]));

    expect(movements).toHaveLength(2);
    expectDecimal(movementsByLot.get(ids.earlyLot)?.quantity, "3");
    expectDecimal(movementsByLot.get(ids.secondLot)?.quantity, "2.5");
    expect(movementsByLot.has(ids.laterLot)).toBe(false);
    for (const movement of movements) {
      expect(movement).toMatchObject({
        householdId: ids.household,
        itemId: ids.item,
        actorUserId: ids.user,
        catId: ids.cat,
        note: "晚餐",
        unit: "罐",
      });
    }
  });
});

function migrationStatements() {
  return migrationSql
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function seedInventory(db: ReturnType<typeof drizzle<typeof schema>>) {
  await db.transaction(async (tx) => {
    await tx.insert(user).values({
      id: ids.user,
      name: "Owner",
      email: "owner@example.test",
    });
    await tx.insert(households).values({ id: ids.household, name: "猫屋" });
    await tx.insert(householdMembers).values({
      householdId: ids.household,
      userId: ids.user,
      role: "owner",
    });
  });
  await db.insert(cats).values({
    id: ids.cat,
    householdId: ids.household,
    name: "年糕",
  });
  await db.insert(itemCategories).values({
    id: ids.category,
    householdId: ids.household,
    name: "主食罐",
  });
  await db.insert(items).values({
    id: ids.item,
    householdId: ids.household,
    categoryId: ids.category,
    name: "鸡肉主食罐",
    defaultUnit: "罐",
  });

  await db.insert(stockLots).values([
    {
      id: ids.laterLot,
      householdId: ids.household,
      itemId: ids.item,
      initialQuantity: "10",
      currentQuantity: "10",
      unit: "罐",
      receivedDate: "2026-05-01",
      expirationDate: "2027-01-01",
    },
    {
      id: ids.secondLot,
      householdId: ids.household,
      itemId: ids.item,
      initialQuantity: "4",
      currentQuantity: "4",
      unit: "罐",
      receivedDate: "2026-05-01",
      expirationDate: "2026-07-01",
    },
    {
      id: ids.earlyLot,
      householdId: ids.household,
      itemId: ids.item,
      initialQuantity: "3",
      currentQuantity: "3",
      unit: "罐",
      receivedDate: "2026-05-01",
      expirationDate: "2026-06-01",
    },
  ]);
}

function expectDecimal(actual: unknown, expected: Decimal.Value) {
  expect(new Decimal(String(actual)).eq(expected)).toBe(true);
}
