import { beforeEach, describe, expect, it, vi } from "vitest";

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  lowItem: "00000000-0000-4000-8000-000000000101",
  trackedItem: "00000000-0000-4000-8000-000000000102",
  expiringLot: "00000000-0000-4000-8000-000000000201",
  expiredLot: "00000000-0000-4000-8000-000000000202",
};

const mocks = vi.hoisted(() => {
  const state: {
    selectResults: Array<Record<string, unknown>[]>;
    insertedValues: Record<string, unknown>[];
  } = {
    selectResults: [],
    insertedValues: [],
  };

  function queryResult(rows: Record<string, unknown>[]) {
    const promise = Promise.resolve(rows);
    return {
      where: vi.fn(() => queryResult(rows)),
      limit: vi.fn(async (count: number) => rows.slice(0, count)),
      innerJoin: vi.fn(() => queryResult(rows)),
      then: promise.then.bind(promise),
      catch: promise.catch.bind(promise),
      finally: promise.finally.bind(promise),
    };
  }

  const from = vi.fn(() => queryResult(state.selectResults.shift() ?? []));
  const select = vi.fn(() => ({ from }));
  const values = vi.fn(async (value: Record<string, unknown>) => {
    state.insertedValues.push(value);
  });
  const insert = vi.fn(() => ({ values }));

  return {
    state,
    db: { select, insert },
    pool: { end: vi.fn() },
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db, pool: mocks.pool }));

import { generateStockNotifications } from "@/worker/notification-worker";

describe("notification worker generation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.insertedValues = [];
    mocks.state.selectResults = [
      [
        {
          id: ids.household,
          timezone: "Asia/Shanghai",
          expirationWarningDays: 30,
          lowStockNotificationEnabled: true,
          expirationNotificationEnabled: true,
        },
      ],
      [
        {
          id: ids.lowItem,
          householdId: ids.household,
          name: "冻干",
          active: true,
          defaultUnit: "袋",
          lowStockThreshold: "3",
        },
      ],
      [],
      [],
      [
        {
          id: ids.trackedItem,
          householdId: ids.household,
          name: "主食罐",
          active: true,
          defaultUnit: "罐",
          trackExpiration: true,
        },
      ],
      [
        {
          id: ids.expiringLot,
          householdId: ids.household,
          itemId: ids.trackedItem,
          currentQuantity: "2",
          unit: "罐",
          status: "active",
          expirationDate: "2026-06-10",
        },
        {
          id: ids.expiredLot,
          householdId: ids.household,
          itemId: ids.trackedItem,
          currentQuantity: "1",
          unit: "罐",
          status: "active",
          expirationDate: "2026-05-30",
        },
      ],
      [],
      [],
    ];
  });

  it("inserts low-stock, expiring, and expired in-app notifications once per unread entity", async () => {
    const summary = await generateStockNotifications(new Date("2026-06-01T00:00:00Z"));

    expect(summary).toEqual({
      households: 1,
      lowStockNotifications: 1,
      expiringNotifications: 1,
      expiredNotifications: 1,
    });
    expect(mocks.state.insertedValues).toMatchObject([
      {
        householdId: ids.household,
        type: "low_stock",
        title: "已缺货：冻干",
        relatedEntityType: "item",
        relatedEntityId: ids.lowItem,
      },
      {
        householdId: ids.household,
        type: "expiring",
        title: "临期：主食罐",
        relatedEntityType: "stock_lot",
        relatedEntityId: ids.expiringLot,
      },
      {
        householdId: ids.household,
        type: "expired",
        title: "已过期：主食罐",
        relatedEntityType: "stock_lot",
        relatedEntityId: ids.expiredLot,
      },
    ]);
  });

  it("does not generate stock notifications for soft-deleted items", async () => {
    mocks.state.selectResults = [
      [
        {
          id: ids.household,
          timezone: "Asia/Shanghai",
          expirationWarningDays: 30,
          lowStockNotificationEnabled: true,
          expirationNotificationEnabled: true,
        },
      ],
      [
        {
          id: ids.lowItem,
          householdId: ids.household,
          name: "已删除冻干",
          active: true,
          deletedAt: new Date("2026-06-01T00:00:00Z"),
          defaultUnit: "袋",
          lowStockThreshold: "3",
        },
      ],
      [],
      [],
      [
        {
          id: ids.trackedItem,
          householdId: ids.household,
          name: "已删除罐头",
          active: true,
          deletedAt: new Date("2026-06-01T00:00:00Z"),
          defaultUnit: "罐",
          trackExpiration: true,
        },
      ],
      [
        {
          id: ids.expiredLot,
          householdId: ids.household,
          itemId: ids.trackedItem,
          currentQuantity: "1",
          unit: "罐",
          status: "active",
          expirationDate: "2026-05-30",
        },
      ],
    ];

    const summary = await generateStockNotifications(new Date("2026-06-01T00:00:00Z"));

    expect(summary).toEqual({
      households: 1,
      lowStockNotifications: 0,
      expiringNotifications: 0,
      expiredNotifications: 0,
    });
    expect(mocks.state.insertedValues).toEqual([]);
  });

  it("falls back to Asia/Shanghai when a household timezone is missing", async () => {
    mocks.state.selectResults = [
      [
        {
          id: ids.household,
          timezone: null,
          expirationWarningDays: 0,
          lowStockNotificationEnabled: false,
          expirationNotificationEnabled: true,
        },
      ],
      [
        {
          id: ids.trackedItem,
          householdId: ids.household,
          name: "主食罐",
          active: true,
          defaultUnit: "罐",
          trackExpiration: true,
        },
      ],
      [
        {
          id: ids.expiringLot,
          householdId: ids.household,
          itemId: ids.trackedItem,
          currentQuantity: "2",
          unit: "罐",
          status: "active",
          expirationDate: "2026-05-31",
        },
      ],
      [],
    ];

    const summary = await generateStockNotifications(new Date("2026-05-31T15:30:00.000Z"));

    expect(summary).toMatchObject({
      expiringNotifications: 1,
      expiredNotifications: 0,
    });
    expect(mocks.state.insertedValues[0]).toMatchObject({
      type: "expiring",
      title: "临期：主食罐",
    });
  });
});
