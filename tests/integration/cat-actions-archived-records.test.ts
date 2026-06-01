import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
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
  archivedItem: "00000000-0000-4000-8000-000000000202",
  cat: "00000000-0000-4000-8000-000000000301",
  archivedCat: "00000000-0000-4000-8000-000000000302",
  health: "00000000-0000-4000-8000-000000000401",
  archivedCatHealth: "00000000-0000-4000-8000-000000000402",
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
    parseAndValidateCustomFields: vi.fn(),
    revalidatePath: vi.fn(),
    redirect: vi.fn((url: string) => {
      throw new Error(`REDIRECT:${url}`);
    }),
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));
vi.mock("@/lib/session", () => ({ requireUserContext: mocks.requireUserContext }));
vi.mock("@/server/custom-fields", () => ({
  parseAndValidateCustomFields: mocks.parseAndValidateCustomFields,
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import { createHealthEventAction, updateHealthEventAction, upsertPreferenceAction } from "@/server/actions/cats";

let pg: PGlite;

describe("cat actions with archived records", () => {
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
    mocks.parseAndValidateCustomFields.mockResolvedValue({});

    await seedArchivedRecords(mocks.state.db);
  });

  afterEach(async () => {
    vi.clearAllMocks();
    await pg.close();
  });

  it("rejects forged preference writes for a soft-deleted cat", async () => {
    await expect(upsertPreferenceAction(preferenceFormData(ids.archivedCat, ids.item))).rejects.toThrow(
      "猫咪或物品不存在",
    );

    await expect(countPreferences()).resolves.toBe(0);
  });

  it("rejects forged preference writes for a soft-deleted item", async () => {
    await expect(upsertPreferenceAction(preferenceFormData(ids.cat, ids.archivedItem))).rejects.toThrow(
      "猫咪或物品不存在",
    );

    await expect(countPreferences()).resolves.toBe(0);
  });

  it("rejects forged health events for a soft-deleted cat", async () => {
    await expect(createHealthEventAction(healthEventFormData(ids.archivedCat, ids.item))).rejects.toThrow(
      "猫咪不存在或无权访问",
    );

    await expect(countHealthEvents()).resolves.toBe(0);
  });

  it("rejects forged health events for a soft-deleted related item", async () => {
    await expect(createHealthEventAction(healthEventFormData(ids.cat, ids.archivedItem))).rejects.toThrow(
      "关联物品不存在或无权访问",
    );

    await expect(countHealthEvents()).resolves.toBe(0);
  });

  it("rejects forged health-event edits when the event cat is soft-deleted", async () => {
    await insertHealthEvent(ids.archivedCatHealth, ids.archivedCat, ids.item);

    await expect(updateHealthEventAction(editHealthEventFormData(ids.archivedCatHealth, ids.item))).rejects.toThrow(
      "健康事件不存在或无权访问",
    );
  });

  it("rejects forged health-event edits to a soft-deleted related item", async () => {
    await insertHealthEvent(ids.health, ids.cat, ids.item);

    await expect(updateHealthEventAction(editHealthEventFormData(ids.health, ids.archivedItem))).rejects.toThrow(
      "关联物品不存在或无权访问",
    );
  });
});

function migrationStatements() {
  return migrationSql
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function seedArchivedRecords(db: ReturnType<typeof drizzle<typeof schema>>) {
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
  await db.insert(items).values([
    {
      id: ids.item,
      householdId: ids.household,
      categoryId: ids.category,
      name: "Active Food",
      defaultUnit: "can",
    },
    {
      id: ids.archivedItem,
      householdId: ids.household,
      categoryId: ids.category,
      name: "Archived Food",
      defaultUnit: "can",
      deletedAt: new Date("2026-06-01T00:00:00Z"),
    },
  ]);
  await db.insert(cats).values([
    {
      id: ids.cat,
      householdId: ids.household,
      name: "Active Cat",
    },
    {
      id: ids.archivedCat,
      householdId: ids.household,
      name: "Archived Cat",
      deletedAt: new Date("2026-06-01T00:00:00Z"),
    },
  ]);
}

function preferenceFormData(catId: string, itemId: string) {
  const formData = new FormData();
  formData.set("catId", catId);
  formData.set("itemId", itemId);
  formData.set("rating", "5");
  formData.set("preferenceLabel", "love");
  formData.set("reactionTags", "");
  formData.set("lastObservedAt", "");
  formData.set("notes", "");
  return formData;
}

function healthEventFormData(catId: string, itemId: string) {
  const formData = new FormData();
  formData.set("catId", catId);
  formData.set("eventType", "vomit");
  formData.set("severity", "low");
  formData.set("occurredAt", "2026-06-01T09:00");
  formData.set("relatedItemId", itemId);
  formData.set("relatedStockMovementId", "");
  formData.set("title", "呕吐记录");
  formData.set("description", "观察记录");
  formData.set("treatment", "");
  formData.set("customFields", "{}");
  return formData;
}

function editHealthEventFormData(healthEventId: string, itemId: string) {
  const formData = new FormData();
  formData.set("healthEventId", healthEventId);
  formData.set("eventType", "medicine");
  formData.set("severity", "medium");
  formData.set("occurredAt", "2026-06-01T10:00");
  formData.set("relatedItemId", itemId);
  formData.set("relatedStockMovementId", "");
  formData.set("title", "更新健康事件");
  formData.set("description", "更新记录");
  formData.set("treatment", "");
  formData.set("customFields", "{}");
  return formData;
}

async function insertHealthEvent(healthEventId: string, catId: string, itemId: string) {
  await mocks.state.db!.insert(healthEvents).values({
    id: healthEventId,
    householdId: ids.household,
    catId,
    eventType: "vomit",
    severity: "low",
    occurredAt: new Date("2026-06-01T02:00:00Z"),
    relatedItemId: itemId,
    title: "Existing health event",
    description: "Existing record",
    createdByUserId: ids.user,
  });
}

async function countPreferences() {
  const rows = await mocks.state.db!.select().from(catItemPreferences);
  return rows.length;
}

async function countHealthEvents() {
  const rows = await mocks.state.db!.select().from(healthEvents).where(eq(healthEvents.householdId, ids.household));
  return rows.length;
}
