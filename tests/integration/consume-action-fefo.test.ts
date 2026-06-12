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
  shoppingListItems,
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

import { consumeAction, discardLotAction, inboundAction } from "@/server/actions/inventory";
import { upsertCustomFieldAction } from "@/server/actions/settings";
import { getItemDetailPageData } from "@/server/queries/inventory";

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
      "REDIRECT:/app/consume?success=%E6%B6%88%E8%80%97%E5%B7%B2%E8%AE%B0%E5%BD%95%EF%BC%9A%E5%B7%B2%E6%8C%89%20FEFO%20%E4%BB%8E%202%20%E4%B8%AA%E6%89%B9%E6%AC%A1%E6%89%A3%E5%87%8F%205.5%20%E7%BD%90",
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

  it("creates a stock lot and matching inbound movement in one action", async () => {
    const formData = new FormData();
    formData.set("itemId", ids.item);
    formData.set("quantity", "6");
    formData.set("unit", "罐");
    formData.set("purchaseDate", "2026-05-30");
    formData.set("receivedDate", "2026-06-01");
    formData.set("expirationDate", "2026-12-31");
    formData.set("lotNote", "整箱入库");

    await expect(inboundAction(formData)).rejects.toThrow(
      `REDIRECT:/app/items/${ids.item}?success=%E5%85%A5%E5%BA%93%E6%88%90%E5%8A%9F%EF%BC%8C%E5%BA%93%E5%AD%98%E5%B7%B2%E6%9B%B4%E6%96%B0`,
    );

    const createdLots = await mocks.state.db!
      .select()
      .from(stockLots)
      .where(eq(stockLots.lotNote, "整箱入库"));
    expect(createdLots).toHaveLength(1);
    const [createdLot] = createdLots;
    expect(createdLot).toMatchObject({
      householdId: ids.household,
      itemId: ids.item,
      unit: "罐",
      purchaseDate: "2026-05-30",
      receivedDate: "2026-06-01",
      expirationDate: "2026-12-31",
      status: "active",
    });
    expectDecimal(createdLot.initialQuantity, "6");
    expectDecimal(createdLot.currentQuantity, "6");

    const movements = await mocks.state.db!
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.stockLotId, createdLot.id));
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({
      householdId: ids.household,
      itemId: ids.item,
      stockLotId: createdLot.id,
      type: "inbound",
      unit: "罐",
      actorUserId: ids.user,
      note: "整箱入库",
    });
    expectDecimal(movements[0]?.quantity, "6");
  });

  it("keeps stock lot custom-field labels visible after shopping-list inbound", async () => {
    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "owner",
    });

    const definitionForm = new FormData();
    definitionForm.set("entityType", "stock_lot");
    definitionForm.set("fieldType", "select");
    definitionForm.set("key", "lotSource");
    definitionForm.set("label", "批次来源");
    definitionForm.set("options", "网购\n线下");
    definitionForm.append("required", "off");
    definitionForm.append("active", "off");
    definitionForm.append("active", "on");

    await expect(upsertCustomFieldAction(definitionForm)).rejects.toThrow(
      "REDIRECT:/app/settings/custom-fields?success=%E8%87%AA%E5%AE%9A%E4%B9%89%E5%AD%97%E6%AE%B5%E5%B7%B2%E4%BF%9D%E5%AD%98",
    );

    await mocks.state.db!.insert(shoppingListItems).values({
      id: "00000000-0000-4000-8000-000000000801",
      householdId: ids.household,
      itemId: ids.item,
      status: "ordered",
      desiredQuantity: "6",
      unit: "罐",
      reason: "low_stock",
      createdByUserId: ids.user,
    });

    const formData = new FormData();
    formData.set("itemId", ids.item);
    formData.set("quantity", "6");
    formData.set("unit", "罐");
    formData.set("receivedDate", "2026-06-01");
    formData.set("shoppingListItemId", "00000000-0000-4000-8000-000000000801");
    formData.set("customField:lotSource", "网购");

    await expect(inboundAction(formData)).rejects.toThrow(
      `REDIRECT:/app/items/${ids.item}?success=%E5%85%A5%E5%BA%93%E6%88%90%E5%8A%9F%EF%BC%8C%E5%BA%93%E5%AD%98%E5%B7%B2%E6%9B%B4%E6%96%B0`,
    );

    const detail = await getItemDetailPageData(ids.item);
    expect(detail.customFields.stockLot).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "lotSource", label: "批次来源", active: true }),
      ]),
    );
    expect(detail.item?.lots).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ customFields: { lotSource: "网购" } }),
      ]),
    );
  });

  it("discarding a lot zeroes it out and writes a discard movement", async () => {
    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "owner",
    });

    const formData = new FormData();
    formData.set("itemId", ids.item);
    formData.set("lotId", ids.secondLot);
    formData.set("reason", "过期丢弃");

    await expect(discardLotAction(formData)).rejects.toThrow(
      `REDIRECT:/app/items/${ids.item}?success=%E6%89%B9%E6%AC%A1%E5%B7%B2%E4%B8%A2%E5%BC%83%E5%B9%B6%E8%AE%B0%E5%BD%95%E6%B5%81%E6%B0%B4`,
    );

    const [discardedLot] = await mocks.state.db!
      .select({
        id: stockLots.id,
        currentQuantity: stockLots.currentQuantity,
        status: stockLots.status,
      })
      .from(stockLots)
      .where(eq(stockLots.id, ids.secondLot));
    expect(discardedLot).toMatchObject({
      id: ids.secondLot,
      status: "discarded",
    });
    expectDecimal(discardedLot.currentQuantity, "0");

    const movements = await mocks.state.db!
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.stockLotId, ids.secondLot));
    expect(movements).toHaveLength(1);
    expect(movements[0]).toMatchObject({
      householdId: ids.household,
      itemId: ids.item,
      stockLotId: ids.secondLot,
      type: "discard",
      unit: "罐",
      actorUserId: ids.user,
      note: "过期丢弃",
      metadata: { beforeQuantity: "4.000", reason: "过期丢弃" },
    });
    expectDecimal(movements[0]?.quantity, "4");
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
