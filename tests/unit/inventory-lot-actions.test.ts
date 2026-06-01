import { beforeEach, describe, expect, it, vi } from "vitest";

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  user: "user-a",
  item: "00000000-0000-4000-8000-000000000101",
  lot: "00000000-0000-4000-8000-000000000201",
};

const mocks = vi.hoisted(() => {
  const state: {
    lot: Record<string, unknown> | null;
    capturedLotUpdate?: Record<string, unknown>;
    capturedMovement?: Record<string, unknown>;
  } = {
    lot: null,
  };

  const forUpdate = vi.fn(async () => (state.lot ? [state.lot] : []));
  const limit = vi.fn(() => ({ for: forUpdate }));
  const selectWhere = vi.fn(() => ({ limit }));
  const from = vi.fn(() => ({ where: selectWhere }));
  const select = vi.fn(() => ({ from }));

  const updateWhere = vi.fn(async () => undefined);
  const set = vi.fn((values: Record<string, unknown>) => {
    state.capturedLotUpdate = values;
    return { where: updateWhere };
  });
  const update = vi.fn(() => ({ set }));

  const values = vi.fn(async (movement: Record<string, unknown>) => {
    state.capturedMovement = movement;
  });
  const insert = vi.fn(() => ({ values }));
  const tx = { select, update, insert };

  return {
    state,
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

import {
  adjustLotAction,
  archiveItemAction,
  discardLotAction,
  inboundAction,
  openLotAction,
} from "@/server/actions/inventory";

describe("inventory lot server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.lot = lot();
    mocks.state.capturedLotUpdate = undefined;
    mocks.state.capturedMovement = undefined;
    mocks.parseAndValidateCustomFields.mockResolvedValue({});
    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "owner",
    });
  });

  it("rejects duplicate open actions without creating another open movement", async () => {
    mocks.state.lot = lot({ openedAt: "2026-06-01" });
    const formData = lotFormData();

    await expect(openLotAction(formData)).rejects.toThrow(
      `REDIRECT:/app/items/${ids.item}?error=%E6%89%B9%E6%AC%A1%E5%B7%B2%E5%BC%80%E5%B0%81`,
    );

    expect(mocks.state.capturedLotUpdate).toBeUndefined();
    expect(mocks.state.capturedMovement).toBeUndefined();
  });

  it("rejects empty or depleted lots during discard instead of reporting a false success", async () => {
    mocks.state.lot = lot({ currentQuantity: "0", status: "depleted" });
    const formData = lotFormData();
    formData.set("reason", "过期");

    await expect(discardLotAction(formData)).rejects.toThrow(
      `REDIRECT:/app/items/${ids.item}?error=%E5%8F%AA%E6%9C%89%E5%8F%AF%E7%94%A8%E4%B8%94%E6%9C%89%E5%BA%93%E5%AD%98%E7%9A%84%E6%89%B9%E6%AC%A1%E5%8F%AF%E4%BB%A5%E4%B8%A2%E5%BC%83`,
    );

    expect(mocks.state.capturedLotUpdate).toBeUndefined();
    expect(mocks.state.capturedMovement).toBeUndefined();
  });

  it("turns nonnumeric adjust quantities into a field-level form error", async () => {
    const formData = lotFormData();
    formData.set("currentQuantity", "not-a-number");
    formData.set("reason", "盘点");

    await expect(adjustLotAction(formData)).rejects.toThrow(
      `REDIRECT:/app/items/${ids.item}?error=%E8%AF%B7%E8%BE%93%E5%85%A5%E6%9C%89%E6%95%88%E6%95%B0%E9%87%8F&field=currentQuantity`,
    );

    expect(mocks.db.transaction).not.toHaveBeenCalled();
  });

  it("allows members to adjust and open lots without granting destructive discard access", async () => {
    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "member",
    });

    const adjustFormData = lotFormData();
    adjustFormData.set("currentQuantity", "3");
    adjustFormData.set("reason", "盘点");
    await expect(adjustLotAction(adjustFormData)).rejects.toThrow(
      `REDIRECT:/app/items/${ids.item}?success=%E6%89%B9%E6%AC%A1%E6%95%B0%E9%87%8F%E5%B7%B2%E8%B0%83%E6%95%B4`,
    );
    expect(mocks.state.capturedMovement).toMatchObject({ type: "adjust", quantity: "1" });

    vi.clearAllMocks();
    mocks.state.lot = lot();
    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "member",
    });

    await expect(openLotAction(lotFormData())).rejects.toThrow(
      `REDIRECT:/app/items/${ids.item}?success=%E6%89%B9%E6%AC%A1%E5%B7%B2%E6%A0%87%E8%AE%B0%E5%BC%80%E5%B0%81`,
    );
    expect(mocks.state.capturedMovement).toMatchObject({ type: "open" });

    const discardFormData = lotFormData();
    discardFormData.set("reason", "过期");
    await expect(discardLotAction(discardFormData)).rejects.toThrow(
      "无权限执行操作：inventory:discard",
    );
  });

  it("rejects malformed open-lot ids before touching the database", async () => {
    const formData = lotFormData();
    formData.set("lotId", "not-a-uuid");

    await expect(openLotAction(formData)).rejects.toThrow(
      `REDIRECT:/app/items/${ids.item}?error=%E8%AF%B7%E9%80%89%E6%8B%A9%E6%9C%89%E6%95%88%E8%AE%B0%E5%BD%95&field=lotId`,
    );

    expect(mocks.db.transaction).not.toHaveBeenCalled();
  });

  it("rejects malformed archive item ids before updating records", async () => {
    const formData = new FormData();
    formData.set("itemId", "not-a-uuid");

    await expect(archiveItemAction(formData)).rejects.toThrow(
      "/app/inventory?error=%E8%AF%B7%E9%80%89%E6%8B%A9%E6%9C%89%E6%95%88%E8%AE%B0%E5%BD%95&field=itemId",
    );

    expect(mocks.state.capturedLotUpdate).toBeUndefined();
  });

  it.each([
    ["purchaseDate", "2026-02-30", "请输入有效购买日期"],
    ["receivedDate", "2026-02-30", "请输入有效入库日期"],
    ["expirationDate", "not-a-date", "请输入有效过期日期"],
  ])("rejects invalid inbound %s before opening a transaction", async (field, value, message) => {
    const formData = inboundFormData();
    formData.set(field, value);

    await expect(inboundAction(formData)).rejects.toThrow("REDIRECT:");

    expect(mocks.db.transaction).not.toHaveBeenCalled();
    expect(decodeURIComponent(mocks.redirect.mock.calls[0][0])).toContain(
      `error=${message}&field=${field}`,
    );
  });
});

function lot(overrides: Record<string, unknown> = {}) {
  return {
    id: ids.lot,
    householdId: ids.household,
    itemId: ids.item,
    currentQuantity: "4",
    unit: "袋",
    status: "active",
    openedAt: null,
    ...overrides,
  };
}

function lotFormData() {
  const formData = new FormData();
  formData.set("itemId", ids.item);
  formData.set("lotId", ids.lot);
  return formData;
}

function inboundFormData() {
  const formData = new FormData();
  formData.set("itemId", ids.item);
  formData.set("quantity", "2");
  formData.set("unit", "袋");
  formData.set("purchaseDate", "");
  formData.set("receivedDate", "2026-06-01");
  formData.set("expirationDate", "");
  formData.set("locationId", "");
  formData.set("lotNote", "");
  formData.set("shoppingListItemId", "");
  formData.set("customFields", "{}");
  return formData;
}
