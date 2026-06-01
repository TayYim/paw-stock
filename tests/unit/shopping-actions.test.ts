import { beforeEach, describe, expect, it, vi } from "vitest";

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  user: "user-a",
  item: "00000000-0000-4000-8000-000000000101",
};

const mocks = vi.hoisted(() => {
  const state: {
    selectResults: Array<Record<string, unknown>[]>;
    inserted?: Record<string, unknown>;
    updateResult: Record<string, unknown>[];
    capturedUpdate?: Record<string, unknown>;
  } = {
    selectResults: [],
    updateResult: [],
  };

  const limit = vi.fn(async () => state.selectResults.shift() ?? []);
  const orderBy = vi.fn(() => ({ limit }));
  const where = vi.fn(() => ({ limit, orderBy }));
  const from = vi.fn(() => ({ where }));
  const select = vi.fn(() => ({ from }));
  const values = vi.fn(async (entry: Record<string, unknown>) => {
    state.inserted = entry;
    return [];
  });
  const insert = vi.fn(() => ({ values }));
  const updateReturning = vi.fn(async () => state.updateResult);
  const updateWhere = vi.fn(() => ({ returning: updateReturning }));
  const set = vi.fn((entry: Record<string, unknown>) => {
    state.capturedUpdate = entry;
    return { where: updateWhere };
  });
  const update = vi.fn(() => ({ set }));
  const tx = { select, insert, update };
  type TransactionMock = { select: typeof select; insert: typeof insert; update: typeof update };
  const transaction = vi.fn(async (callback: (tx: TransactionMock) => Promise<unknown>) => callback(tx));

  return {
    state,
    db: { transaction, update },
    requireUserContext: vi.fn(),
    revalidatePath: vi.fn(),
    redirect: vi.fn((url: string) => {
      throw new Error(`REDIRECT:${url}`);
    }),
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));
vi.mock("@/lib/session", () => ({ requireUserContext: mocks.requireUserContext }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import {
  addLowStockShoppingItemAction,
  addShoppingItemAction,
  updateShoppingStatusAction,
} from "@/server/actions/shopping";

describe("shopping server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.selectResults = [[{ id: ids.item }], []];
    mocks.state.inserted = undefined;
    mocks.state.updateResult = [];
    mocks.state.capturedUpdate = undefined;
    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "owner",
    });
  });

  it("rejects invalid desired shopping quantities before touching the database", async () => {
    const formData = shoppingFormData();
    formData.set("desiredQuantity", "abc");

    await expect(addShoppingItemAction(formData)).rejects.toThrow("REDIRECT:");

    expect(mocks.db.transaction).not.toHaveBeenCalled();
    expect(decodeURIComponent(mocks.redirect.mock.calls[0][0])).toBe(
      "/app/shopping?error=补货数量必须是有效数字&field=desiredQuantity",
    );
  });

  it("rejects negative desired shopping quantities before touching the database", async () => {
    const formData = shoppingFormData();
    formData.set("desiredQuantity", "-1");

    await expect(addShoppingItemAction(formData)).rejects.toThrow("REDIRECT:");

    expect(mocks.db.transaction).not.toHaveBeenCalled();
    expect(decodeURIComponent(mocks.redirect.mock.calls[0][0])).toBe(
      "/app/shopping?error=补货数量不能为负数&field=desiredQuantity",
    );
  });

  it("preserves out-of-stock reason when adding low-stock page items to shopping", async () => {
    const formData = new FormData();
    formData.set("itemId", ids.item);
    formData.set("desiredQuantity", "3");
    formData.set("unit", "罐");
    formData.set("lowStockReason", "out_of_stock");

    await expect(addLowStockShoppingItemAction(formData)).rejects.toThrow(
      "REDIRECT:/app/inventory/low-stock",
    );

    expect(mocks.state.inserted).toMatchObject({
      householdId: ids.household,
      itemId: ids.item,
      desiredQuantity: "3",
      unit: "罐",
      reason: "out_of_stock",
      status: "needed",
      createdByUserId: ids.user,
    });
  });

  it("rejects stale or cross-household shopping status updates instead of reporting success", async () => {
    const formData = new FormData();
    formData.set("shoppingListItemId", "00000000-0000-4000-8000-000000000301");
    formData.set("status", "ordered");

    await expect(updateShoppingStatusAction(formData)).rejects.toThrow("补货项不存在或无权访问");

    expect(mocks.state.capturedUpdate).toMatchObject({ status: "ordered" });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});

function shoppingFormData() {
  const formData = new FormData();
  formData.set("itemId", ids.item);
  formData.set("desiredQuantity", "2");
  formData.set("unit", "袋");
  formData.set("reason", "manual");
  return formData;
}
