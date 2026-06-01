import { beforeEach, describe, expect, it, vi } from "vitest";

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  user: "user-a",
  event: "00000000-0000-4000-8000-000000000101",
  cat: "00000000-0000-4000-8000-000000000201",
  otherCat: "00000000-0000-4000-8000-000000000203",
  item: "00000000-0000-4000-8000-000000000202",
  movement: "00000000-0000-4000-8000-000000000301",
};

const mocks = vi.hoisted(() => {
  const state: {
    capturedUpdate?: Record<string, unknown>;
    selectResults: Array<unknown[]>;
    updateResult: unknown[];
  } = {
    selectResults: [],
    updateResult: [],
  };

  const returning = vi.fn(async () => state.updateResult);
  const updateWhere = vi.fn(() => ({ returning }));
  const set = vi.fn((values: Record<string, unknown>) => {
    state.capturedUpdate = values;
    return { where: updateWhere };
  });
  const update = vi.fn(() => ({ set }));

  const limit = vi.fn(async () => state.selectResults.shift() ?? []);
  const selectWhere = vi.fn(() => ({ limit }));
  const from = vi.fn(() => ({ where: selectWhere }));
  const select = vi.fn(() => ({ from }));
  const tx = { select, update };

  return {
    state,
    db: {
      update,
      transaction: vi.fn(async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
      ),
    },
    requireUserContext: vi.fn(),
    parseAndValidateCustomFields: vi.fn(),
    redirect: vi.fn((url: string) => {
      throw new Error(`REDIRECT:${url}`);
    }),
    revalidatePath: vi.fn(),
    returning,
    set,
    update,
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));
vi.mock("@/lib/session", () => ({
  requireUserContext: mocks.requireUserContext,
}));
vi.mock("@/server/custom-fields", () => ({
  parseAndValidateCustomFields: mocks.parseAndValidateCustomFields,
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import { updateHealthEventAction } from "@/server/actions/cats";

describe("health event edit action", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.state.capturedUpdate = undefined;
    mocks.state.selectResults = [
      [{ catId: ids.cat, relatedItemId: null, customFields: { inactiveAppetite: "历史" } }],
      [{ id: ids.cat }],
      [{ id: ids.movement, itemId: ids.item, catId: ids.cat, type: "consume" }],
    ];
    mocks.state.updateResult = [{ catId: ids.cat, relatedItemId: ids.item }];
    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "admin",
    });
    mocks.parseAndValidateCustomFields.mockResolvedValue({ appetite: "low" });
  });

  it("updates every editable health-event field and validates custom fields for the household", async () => {
    const formData = new FormData();
    formData.set("healthEventId", ids.event);
    formData.set("eventType", "medicine");
    formData.set("severity", "");
    formData.set("occurredAt", "2026-06-01T11:25");
    formData.set("relatedItemId", "");
    formData.set("relatedStockMovementId", ids.movement);
    formData.set("title", "用药记录");
    formData.set("description", "按医嘱服用");
    formData.set("treatment", "");
    formData.set("customFields", '{"appetite":"low"}');

    await expect(updateHealthEventAction(formData)).rejects.toThrow(
      `REDIRECT:/app/cats/${ids.cat}`,
    );

    expect(mocks.parseAndValidateCustomFields).toHaveBeenCalledWith(
      ids.household,
      "health_event",
      '{"appetite":"low"}',
      { inactiveAppetite: "历史" },
    );
    expect(mocks.state.capturedUpdate).toMatchObject({
      eventType: "medicine",
      severity: null,
      occurredAt: new Date("2026-06-01T11:25"),
      relatedItemId: ids.item,
      relatedStockMovementId: ids.movement,
      title: "用药记录",
      description: "按医嘱服用",
      treatment: null,
      vetVisited: false,
      customFields: { appetite: "low" },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/app/items/${ids.item}`);
  });

  it("rejects a related item that is not visible in the current household", async () => {
    mocks.state.selectResults = [
      [{ catId: ids.cat, relatedItemId: null }],
      [{ id: ids.cat }],
      [],
    ];
    const formData = new FormData();
    formData.set("healthEventId", ids.event);
    formData.set("eventType", "medicine");
    formData.set("severity", "low");
    formData.set("occurredAt", "2026-06-01T11:25");
    formData.set("relatedItemId", ids.item);
    formData.set("relatedStockMovementId", "");
    formData.set("title", "用药记录");
    formData.set("description", "按医嘱服用");
    formData.set("treatment", "继续观察");
    formData.set("customFields", "{}");

    await expect(updateHealthEventAction(formData)).rejects.toThrow("关联物品不存在或无权访问");

    expect(mocks.state.capturedUpdate).toBeUndefined();
  });

  it("rejects a related stock movement that is not a consumption record", async () => {
    mocks.state.selectResults = [
      [{ catId: ids.cat, relatedItemId: null }],
      [{ id: ids.cat }],
      [{ id: ids.movement, itemId: ids.item, catId: ids.cat, type: "inbound" }],
    ];
    const formData = baseEditFormData();
    formData.set("relatedStockMovementId", ids.movement);

    await expect(updateHealthEventAction(formData)).rejects.toThrow("只能关联消耗记录");

    expect(mocks.state.capturedUpdate).toBeUndefined();
  });

  it("rejects a related stock movement for another cat", async () => {
    mocks.state.selectResults = [
      [{ catId: ids.cat, relatedItemId: null }],
      [{ id: ids.cat }],
      [{ id: ids.movement, itemId: ids.item, catId: ids.otherCat, type: "consume" }],
    ];
    const formData = baseEditFormData();
    formData.set("relatedStockMovementId", ids.movement);

    await expect(updateHealthEventAction(formData)).rejects.toThrow("关联消耗记录不属于该猫咪");

    expect(mocks.state.capturedUpdate).toBeUndefined();
  });

  it("rejects invalid occurrence dates before loading records", async () => {
    const formData = baseEditFormData();
    formData.set("occurredAt", "not-a-date");

    await expect(updateHealthEventAction(formData)).rejects.toThrow("请输入有效发生时间");

    expect(mocks.db.transaction).not.toHaveBeenCalled();
    expect(mocks.state.capturedUpdate).toBeUndefined();
  });
});

function baseEditFormData() {
  const formData = new FormData();
  formData.set("healthEventId", ids.event);
  formData.set("eventType", "medicine");
  formData.set("severity", "low");
  formData.set("occurredAt", "2026-06-01T11:25");
  formData.set("relatedItemId", "");
  formData.set("relatedStockMovementId", "");
  formData.set("title", "用药记录");
  formData.set("description", "按医嘱服用");
  formData.set("treatment", "继续观察");
  formData.set("customFields", "{}");
  return formData;
}
