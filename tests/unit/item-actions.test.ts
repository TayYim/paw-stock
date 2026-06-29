import { beforeEach, describe, expect, it, vi } from "vitest";

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  user: "user-a",
  category: "00000000-0000-4000-8000-000000000101",
  item: "00000000-0000-4000-8000-000000000201",
};

const mocks = vi.hoisted(() => {
  const state: {
    selectResults: Array<unknown[]>;
    capturedInserts: Record<string, unknown>[];
  } = {
    selectResults: [],
    capturedInserts: [],
  };

  const limit = vi.fn(async () => state.selectResults.shift() ?? []);
  const where = vi.fn(() => ({ limit }));
  const from = vi.fn(() => ({ where }));
  const select = vi.fn(() => ({ from }));

  const returning = vi.fn(async () => [{ id: ids.item }]);
  const values = vi.fn((insertValues: Record<string, unknown>) => {
    state.capturedInserts.push(insertValues);
    if (insertValues.name === "默认分类") {
      return {
        returning: vi.fn(async () => [{ id: ids.category }]),
      };
    }
    return { returning };
  });
  const insert = vi.fn(() => ({ values }));
  const tx = { select, insert };

  return {
    state,
    tx,
    db: {
      transaction: vi.fn(async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
      ),
    },
    requireUserContext: vi.fn(),
    redirect: vi.fn((url: string) => {
      throw new Error(`REDIRECT:${url}`);
    }),
    revalidatePath: vi.fn(),
    parseAndValidateCustomFields: vi.fn(),
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));
vi.mock("@/lib/session", () => ({ requireUserContext: mocks.requireUserContext }));
vi.mock("@/server/custom-fields", () => ({
  parseAndValidateCustomFields: mocks.parseAndValidateCustomFields,
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import { createItemAction } from "@/server/actions/inventory";

describe("item server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.selectResults = [];
    mocks.state.capturedInserts = [];
    mocks.parseAndValidateCustomFields.mockResolvedValue({});
    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "owner",
    });
  });

  it("creates a default category when the first inbound item is created in a fresh household", async () => {
    mocks.state.selectResults = [[]];

    await expect(createItemAction(itemFormData())).rejects.toThrow("REDIRECT:/app/inbound?itemId=");

    expect(mocks.state.capturedInserts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          householdId: ids.household,
          name: "默认分类",
        }),
        expect.objectContaining({
          householdId: ids.household,
          name: "全新账户冻干",
          categoryId: ids.category,
          defaultUnit: "袋",
        }),
      ]),
    );
  });
});

function itemFormData() {
  const formData = new FormData();
  formData.set("name", "全新账户冻干");
  formData.set("defaultUnit", "袋");
  formData.set("brand", "");
  formData.set("spec", "");
  formData.set("defaultLocationId", "");
  formData.set("lowStockThreshold", "");
  formData.set("trackExpiration", "on");
  formData.set("notes", "");
  formData.set("barcode", "");
  formData.set("customFields", "{}");
  formData.set("redirectTo", "inbound");
  return formData;
}
