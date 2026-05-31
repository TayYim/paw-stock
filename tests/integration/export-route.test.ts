import { beforeEach, describe, expect, it, vi } from "vitest";

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  user: "user-a",
};

const mocks = vi.hoisted(() => {
  const state: {
    selectResults: Array<Record<string, unknown>[]>;
  } = {
    selectResults: [],
  };

  const where = vi.fn(async () => state.selectResults.shift() ?? []);
  const from = vi.fn(() => ({ where }));
  const select = vi.fn(() => ({ from }));

  return {
    state,
    db: { select },
    getUserContext: vi.fn(),
    where,
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));
vi.mock("@/lib/session", () => ({ getUserContext: mocks.getUserContext }));

import { GET } from "@/app/api/export/route";

describe("export API route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.selectResults = [
      [{ id: "cat-1", householdId: ids.household, name: "年糕" }],
      [{ id: "item-1", householdId: ids.household, name: "鸡肉罐" }],
      [{ id: "lot-1", householdId: ids.household, itemId: "item-1" }],
      [{ id: "movement-1", householdId: ids.household, itemId: "item-1" }],
      [{ id: "preference-1", householdId: ids.household, catId: "cat-1", itemId: "item-1" }],
      [{ id: "health-1", householdId: ids.household, catId: "cat-1" }],
    ];
    mocks.getUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "owner",
    });
  });

  it("exports all supported tables as owner-scoped JSON", async () => {
    const response = await GET(request("format=json"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("application/json");
    expect(response.headers.get("Cache-Control")).toBe("no-store, private");
    expect(await response.json()).toMatchObject({
      cats: [{ id: "cat-1", householdId: ids.household }],
      items: [{ id: "item-1", householdId: ids.household }],
      stock_lots: [{ id: "lot-1", householdId: ids.household }],
      stock_movements: [{ id: "movement-1", householdId: ids.household }],
      cat_item_preferences: [{ id: "preference-1", householdId: ids.household }],
      health_events: [{ id: "health-1", householdId: ids.household }],
    });
    expect(mocks.where).toHaveBeenCalledTimes(6);
  });

  it("exports a selected table as CSV for admins", async () => {
    mocks.getUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "admin",
    });

    const response = await GET(request("format=csv&table=cats"));

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/csv");
    expect(await response.text()).toContain("cats,cat-1");
  });

  it("rejects unauthenticated and viewer export requests", async () => {
    mocks.getUserContext.mockResolvedValueOnce(null);
    await expect(GET(request("format=json"))).resolves.toMatchObject({ status: 401 });

    mocks.getUserContext.mockResolvedValueOnce({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "viewer",
    });
    await expect(GET(request("format=json"))).resolves.toMatchObject({ status: 403 });
  });
});

function request(search: string) {
  return {
    nextUrl: new URL(`http://localhost/api/export?${search}`),
  } as Parameters<typeof GET>[0];
}
