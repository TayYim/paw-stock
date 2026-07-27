import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  householdMembers,
  households,
  itemCategories,
  items,
  stockLots,
  user,
} from "@/db/schema";
import * as schema from "@/db/schema";
import { getTodayInTimeZone } from "@/lib/expiration";

const migrationSql = readFileSync(
  new URL("../../src/db/migrations/0000_youthful_storm.sql", import.meta.url),
  "utf8",
);

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  user: "user-a",
  category: "00000000-0000-4000-8000-000000000101",
  zeroItem: "00000000-0000-4000-8000-000000000201",
  belowItem: "00000000-0000-4000-8000-000000000202",
  equalItem: "00000000-0000-4000-8000-000000000203",
  aboveItem: "00000000-0000-4000-8000-000000000204",
  inactiveLowItem: "00000000-0000-4000-8000-000000000205",
  expiredItem: "00000000-0000-4000-8000-000000000206",
  expiringItem: "00000000-0000-4000-8000-000000000207",
  normalItem: "00000000-0000-4000-8000-000000000208",
  nullExpirationItem: "00000000-0000-4000-8000-000000000209",
  inactiveExpiredItem: "00000000-0000-4000-8000-000000000210",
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

import { getExpiringPageData, getLowStockPageData } from "@/server/queries/inventory";

let pg: PGlite;

describe("inventory alert page data", () => {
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
        name: "猫屋",
        timezone: "Asia/Shanghai",
        expirationWarningDays: 60,
      },
      role: "owner",
    });

    await seedInventoryAlerts(mocks.state.db);
  });

  afterEach(async () => {
    vi.clearAllMocks();
    await pg.close();
  });

  it("lists only active zero-stock and threshold-low items on the low-stock page", async () => {
    const data = await getLowStockPageData();
    const itemNames = data.items.map((item) => item.name);

    expect(itemNames).toHaveLength(3);
    expect(itemNames).toEqual(expect.arrayContaining([
      "零库存物品",
      "低于阈值物品",
      "等于阈值物品",
    ]));
    expect(itemNames).not.toContain("高于阈值物品");
    expect(itemNames).not.toContain("已归档低库存物品");
    expect(data.summary).toEqual({ lowStock: 3, outOfStock: 1 });
  });

  it("lists expired and warning-window lots while excluding null, normal, and inactive lots", async () => {
    const data = await getExpiringPageData();
    const lotNames = data.lots.map((lot) => lot.itemName);

    expect(lotNames).toEqual(["已过期罐头", "临期罐头"]);
    expect(lotNames).not.toContain("远期罐头");
    expect(lotNames).not.toContain("无过期日期罐头");
    expect(lotNames).not.toContain("已归档过期罐头");
    expect(data.summary).toEqual({ expired: 1, expiring: 1 });
    expect(data.warningDays).toBe(60);
  });
});

function migrationStatements() {
  return migrationSql
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

// Dates are computed relative to "today" in the household timezone so the
// expiring-window assertions stay stable regardless of when the test runs.
function dateOffsetFromToday(days: number): string {
  const today = getTodayInTimeZone("Asia/Shanghai");
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function seedInventoryAlerts(db: ReturnType<typeof drizzle<typeof schema>>) {
  await db.transaction(async (tx) => {
    await tx.insert(user).values({
      id: ids.user,
      name: "Owner",
      email: "owner@example.test",
    });
    await tx.insert(households).values({
      id: ids.household,
      name: "猫屋",
      timezone: "Asia/Shanghai",
      expirationWarningDays: 60,
    });
    await tx.insert(householdMembers).values({
      householdId: ids.household,
      userId: ids.user,
      role: "owner",
    });
  });
  await db.insert(itemCategories).values({
    id: ids.category,
    householdId: ids.household,
    name: "主食罐",
  });
  await db.insert(items).values([
    item(ids.zeroItem, "零库存物品"),
    item(ids.belowItem, "低于阈值物品", { lowStockThreshold: "3" }),
    item(ids.equalItem, "等于阈值物品", { lowStockThreshold: "3" }),
    item(ids.aboveItem, "高于阈值物品", { lowStockThreshold: "3" }),
    item(ids.inactiveLowItem, "已归档低库存物品", { lowStockThreshold: "3", active: false }),
    item(ids.expiredItem, "已过期罐头"),
    item(ids.expiringItem, "临期罐头"),
    item(ids.normalItem, "远期罐头"),
    item(ids.nullExpirationItem, "无过期日期罐头"),
    item(ids.inactiveExpiredItem, "已归档过期罐头", { active: false }),
  ]);
  await db.insert(stockLots).values([
    // Expiration dates well outside the 60-day warning window.
    lot("00000000-0000-4000-8000-000000000301", ids.belowItem, "2", dateOffsetFromToday(200)),
    lot("00000000-0000-4000-8000-000000000302", ids.equalItem, "3", dateOffsetFromToday(200)),
    lot("00000000-0000-4000-8000-000000000303", ids.aboveItem, "4", dateOffsetFromToday(200)),
    lot("00000000-0000-4000-8000-000000000304", ids.inactiveLowItem, "0", null),
    lot("00000000-0000-4000-8000-000000000305", ids.expiredItem, "1", dateOffsetFromToday(-30)),
    lot("00000000-0000-4000-8000-000000000306", ids.expiringItem, "1", dateOffsetFromToday(14)),
    lot("00000000-0000-4000-8000-000000000307", ids.normalItem, "1", dateOffsetFromToday(300)),
    lot("00000000-0000-4000-8000-000000000308", ids.nullExpirationItem, "1", null),
    lot("00000000-0000-4000-8000-000000000309", ids.inactiveExpiredItem, "1", dateOffsetFromToday(-30)),
  ]);
}

function item(
  id: string,
  name: string,
  overrides: Partial<typeof items.$inferInsert> = {},
) {
  return {
    id,
    householdId: ids.household,
    categoryId: ids.category,
    name,
    defaultUnit: "罐",
    ...overrides,
  };
}

function lot(id: string, itemId: string, quantity: string, expirationDate: string | null) {
  return {
    id,
    householdId: ids.household,
    itemId,
    initialQuantity: quantity,
    currentQuantity: quantity,
    unit: "罐",
    receivedDate: "2026-06-01",
    expirationDate,
  };
}
