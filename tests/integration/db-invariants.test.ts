import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  householdMembers,
  households,
  itemCategories,
  items,
  stockLots,
  stockMovements,
  user,
} from "@/db/schema";
import * as schema from "@/db/schema";

const ids = {
  householdA: "00000000-0000-4000-8000-000000000001",
  householdB: "00000000-0000-4000-8000-000000000002",
  householdAOwner: "owner-household-a",
  householdBOwner: "owner-household-b",
  userA: "user-a",
  categoryA: "00000000-0000-4000-8000-000000000101",
  categoryB: "00000000-0000-4000-8000-000000000102",
  categoryDuplicate: "00000000-0000-4000-8000-000000000103",
  itemA: "00000000-0000-4000-8000-000000000201",
  itemB: "00000000-0000-4000-8000-000000000202",
  lotA: "00000000-0000-4000-8000-000000000301",
  invalidLot: "00000000-0000-4000-8000-000000000302",
  ownerInvariantHousehold: "00000000-0000-4000-8000-000000000401",
  ownerInvariantUser: "owner-invariant-user",
};

let pg: PGlite;
let db: ReturnType<typeof drizzle<typeof schema>>;

describe("database-backed invariants", () => {
  beforeEach(async () => {
    pg = new PGlite();
    db = drizzle(pg, { schema });

    for (const statement of migrationStatements()) {
      await pg.exec(statement);
    }
  });

  afterEach(async () => {
    await pg.close();
  });

  it("keeps household member roles unambiguous per tenant", async () => {
    await seedHouseholds();
    await db.insert(user).values({
      id: ids.userA,
      name: "Owner",
      email: "owner@example.test",
    });

    await db.insert(householdMembers).values({
      householdId: ids.householdA,
      userId: ids.userA,
      role: "owner",
    });

    await db.insert(householdMembers).values({
      householdId: ids.householdB,
      userId: ids.userA,
      role: "viewer",
    });

    await expectDatabaseRejection(
      db.insert(householdMembers).values({
        householdId: ids.householdA,
        userId: ids.userA,
        role: "admin",
      }),
      /household_members_household_user_unique|23505/i,
    );
  });

  it("rejects database writes that would leave a household without an owner", async () => {
    await db.insert(user).values({
      id: ids.ownerInvariantUser,
      name: "Invariant Owner",
      email: "invariant-owner@example.test",
    });

    await db.transaction(async (tx) => {
      await tx.insert(households).values({
        id: ids.ownerInvariantHousehold,
        name: "Invariant Household",
      });
      await tx.insert(householdMembers).values({
        householdId: ids.ownerInvariantHousehold,
        userId: ids.ownerInvariantUser,
        role: "owner",
      });
    });

    await expectDatabaseRejection(
      db
        .update(householdMembers)
        .set({ role: "admin" })
        .where(eq(householdMembers.householdId, ids.ownerInvariantHousehold)),
      /household_members_household_owner_required|23514/i,
    );

    await expectDatabaseRejection(
      db
        .delete(householdMembers)
        .where(eq(householdMembers.householdId, ids.ownerInvariantHousehold)),
      /household_members_household_owner_required|23514/i,
    );
  });

  it("scopes category names to the household instead of making them globally unique", async () => {
    await seedHouseholds();

    await db.insert(itemCategories).values({
      id: ids.categoryA,
      householdId: ids.householdA,
      name: "主粮",
    });

    await db.insert(itemCategories).values({
      id: ids.categoryB,
      householdId: ids.householdB,
      name: "主粮",
    });

    await expectDatabaseRejection(
      db.insert(itemCategories).values({
        id: ids.categoryDuplicate,
        householdId: ids.householdA,
        name: "主粮",
      }),
      /item_categories_household_name_unique|23505/i,
    );
  });

  it("rejects negative stock lots and non-positive stock movements", async () => {
    await seedInventoryBase();

    await expectDatabaseRejection(
      db.insert(stockLots).values({
        id: ids.invalidLot,
        householdId: ids.householdA,
        itemId: ids.itemA,
        initialQuantity: "1",
        currentQuantity: "-0.001",
        unit: "can",
        receivedDate: "2026-05-31",
      }),
      /stock_lots_current_quantity_nonnegative|23514/i,
    );

    await db.insert(stockLots).values({
      id: ids.lotA,
      householdId: ids.householdA,
      itemId: ids.itemA,
      initialQuantity: "1",
      currentQuantity: "1",
      unit: "can",
      receivedDate: "2026-05-31",
    });

    await expectDatabaseRejection(
      db.insert(stockMovements).values({
        householdId: ids.householdA,
        itemId: ids.itemA,
        stockLotId: ids.lotA,
        type: "consume",
        quantity: "0",
        unit: "can",
        actorUserId: ids.userA,
      }),
      /stock_movements_quantity_positive|23514/i,
    );
  });

  it("rejects tenant-mixed inventory relationships at the database boundary", async () => {
    await seedInventoryBase();
    await db.insert(itemCategories).values({
      id: ids.categoryB,
      householdId: ids.householdB,
      name: "Household B category",
    });
    await db.insert(items).values({
      id: ids.itemB,
      householdId: ids.householdB,
      categoryId: ids.categoryB,
      name: "Household B item",
      defaultUnit: "can",
    });

    await expectDatabaseRejection(
      db.insert(items).values({
        householdId: ids.householdA,
        categoryId: ids.categoryB,
        name: "Mixed category item",
        defaultUnit: "can",
      }),
      /items_household_category_fk|23503/i,
    );

    await expectDatabaseRejection(
      db.insert(stockLots).values({
        householdId: ids.householdA,
        itemId: ids.itemB,
        initialQuantity: "1",
        currentQuantity: "1",
        unit: "can",
        receivedDate: "2026-05-31",
      }),
      /stock_lots_household_item_fk|23503/i,
    );

    await db.insert(stockLots).values({
      id: ids.lotA,
      householdId: ids.householdA,
      itemId: ids.itemA,
      initialQuantity: "1",
      currentQuantity: "1",
      unit: "can",
      receivedDate: "2026-05-31",
    });

    await expectDatabaseRejection(
      db.insert(stockMovements).values({
        householdId: ids.householdA,
        itemId: ids.itemB,
        stockLotId: ids.lotA,
        type: "consume",
        quantity: "1",
        unit: "can",
        actorUserId: ids.userA,
      }),
      /stock_movements_household_item_lot_fk|23503/i,
    );
  });

  it("rejects hard deletion of stock lots and stock movements", async () => {
    await seedInventoryBase();
    await db.insert(stockLots).values({
      id: ids.lotA,
      householdId: ids.householdA,
      itemId: ids.itemA,
      initialQuantity: "1",
      currentQuantity: "1",
      unit: "can",
      receivedDate: "2026-05-31",
    });
    const [movement] = await db
      .insert(stockMovements)
      .values({
        householdId: ids.householdA,
        itemId: ids.itemA,
        stockLotId: ids.lotA,
        type: "inbound",
        quantity: "1",
        unit: "can",
        actorUserId: ids.userA,
      })
      .returning({ id: stockMovements.id });

    await expectDatabaseRejection(
      db.delete(stockMovements).where(eq(stockMovements.id, movement.id)),
      /inventory_history_hard_delete_forbidden|23514/i,
    );

    await expectDatabaseRejection(
      db.delete(stockLots).where(eq(stockLots.id, ids.lotA)),
      /inventory_history_hard_delete_forbidden|23514/i,
    );
  });
});

function migrationStatements() {
  const migrationsDir = new URL("../../src/db/migrations/", import.meta.url);
  return readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((file) => readFileSync(new URL(file, migrationsDir), "utf8"))
    .join("\n--> statement-breakpoint\n")
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function seedHouseholds() {
  await db.transaction(async (tx) => {
    await tx.insert(user).values([
      {
        id: ids.householdAOwner,
        name: "Household A Owner",
        email: "household-a-owner@example.test",
      },
      {
        id: ids.householdBOwner,
        name: "Household B Owner",
        email: "household-b-owner@example.test",
      },
    ]);
    await tx.insert(households).values([
      {
        id: ids.householdA,
        name: "Household A",
      },
      {
        id: ids.householdB,
        name: "Household B",
      },
    ]);
    await tx.insert(householdMembers).values([
      {
        householdId: ids.householdA,
        userId: ids.householdAOwner,
        role: "owner",
      },
      {
        householdId: ids.householdB,
        userId: ids.householdBOwner,
        role: "owner",
      },
    ]);
  });
}

async function seedInventoryBase() {
  await seedHouseholds();
  await db.insert(user).values({
    id: ids.userA,
    name: "Owner",
    email: "inventory-owner@example.test",
  });
  await db.insert(itemCategories).values({
    id: ids.categoryA,
    householdId: ids.householdA,
    name: "主粮",
  });
  await db.insert(items).values({
    id: ids.itemA,
    householdId: ids.householdA,
    categoryId: ids.categoryA,
    name: "Chicken Can",
    defaultUnit: "can",
  });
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
