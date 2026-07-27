import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { householdMembers, households, notifications, user } from "@/db/schema";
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

import { GET } from "@/app/api/notifications/unread/route";
import { getShellData } from "@/server/queries/shell";

let pg: PGlite;

describe("notifications unread API route", () => {
  beforeEach(async () => {
    pg = new PGlite();
    mocks.state.db = drizzle(pg, { schema });

    for (const statement of migrationStatements()) {
      await pg.exec(statement);
    }

    await seedNotifications(mocks.state.db);

    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.ownerA, email: "owner-a@example.test", name: "Owner A" },
      household: {
        id: ids.householdA,
        name: "Household A",
        timezone: "Asia/Shanghai",
        expirationWarningDays: 30,
      },
      role: "owner",
      availableHouseholds: [],
    });
  });

  afterEach(async () => {
    vi.clearAllMocks();
    await pg.close();
  });

  it("counts unread notifications only for the active household and current user or broadcast", async () => {
    await expect(getShellData(await mocks.requireUserContext())).resolves.toMatchObject({
      unreadNotifications: 2,
    });

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ unread: 2 });
  });
});

function migrationStatements() {
  return migrationSql
    .split("--> statement-breakpoint")
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function seedNotifications(db: ReturnType<typeof drizzle<typeof schema>>) {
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

  await db.insert(notifications).values([
    {
      householdId: ids.householdA,
      userId: ids.ownerA,
      type: "low_stock",
      title: "A unread user",
      body: "A unread user",
    },
    {
      householdId: ids.householdA,
      userId: null,
      type: "system",
      title: "A unread broadcast",
      body: "A unread broadcast",
    },
    {
      householdId: ids.householdA,
      userId: ids.ownerA,
      type: "system",
      title: "A read user",
      body: "A read user",
      readAt: new Date("2026-06-01T00:00:00.000Z"),
    },
    {
      householdId: ids.householdA,
      userId: ids.ownerB,
      type: "system",
      title: "A other user",
      body: "A other user",
    },
    {
      householdId: ids.householdB,
      userId: ids.ownerA,
      type: "system",
      title: "B user",
      body: "B user",
    },
  ]);
}
