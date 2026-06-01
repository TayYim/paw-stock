import { beforeEach, describe, expect, it, vi } from "vitest";

const ids = {
  household: "00000000-0000-4000-8000-000000000001",
  user: "user-a",
};

const mocks = vi.hoisted(() => {
  return {
    db: {
      insert: vi.fn(),
      transaction: vi.fn(async () => {
        throw new Error("transaction should not be called");
      }),
    },
    requireUserContext: vi.fn(),
    parseAndValidateCustomFields: vi.fn(),
  };
});

vi.mock("@/db/client", () => ({ db: mocks.db }));
vi.mock("@/lib/session", () => ({ requireUserContext: mocks.requireUserContext }));
vi.mock("@/server/custom-fields", () => ({
  parseAndValidateCustomFields: mocks.parseAndValidateCustomFields,
}));

import { createCatAction, upsertPreferenceAction } from "@/server/actions/cats";

describe("cat server action validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireUserContext.mockResolvedValue({
      user: { id: ids.user },
      household: { id: ids.household },
      role: "owner",
    });
    mocks.parseAndValidateCustomFields.mockResolvedValue({});
  });

  it.each([
    ["abc", "体重必须是有效数字"],
    ["-1", "体重不能为负数"],
  ])("rejects invalid cat weight %s before database writes", async (weightKg, message) => {
    const formData = baseCatFormData();
    formData.set("weightKg", weightKg);

    await expect(createCatAction(formData)).rejects.toThrow(message);

    expect(mocks.parseAndValidateCustomFields).not.toHaveBeenCalled();
    expect(mocks.db.insert).not.toHaveBeenCalled();
  });

  it("rejects invalid cat birth dates before database writes", async () => {
    const formData = baseCatFormData();
    formData.set("birthDate", "2026-02-30");

    await expect(createCatAction(formData)).rejects.toThrow("请输入有效生日");

    expect(mocks.parseAndValidateCustomFields).not.toHaveBeenCalled();
    expect(mocks.db.insert).not.toHaveBeenCalled();
  });

  it("rejects invalid preference observation dates before database writes", async () => {
    const formData = preferenceFormData();
    formData.set("lastObservedAt", "2026-02-30");

    await expect(upsertPreferenceAction(formData)).rejects.toThrow("请输入有效观察日期");

    expect(mocks.db.transaction).not.toHaveBeenCalled();
  });
});

function baseCatFormData() {
  const formData = new FormData();
  formData.set("name", "年糕");
  formData.set("birthDate", "");
  formData.set("sex", "unknown");
  formData.set("weightKg", "");
  formData.set("currentStatus", "normal");
  formData.set("medicalSummary", "");
  formData.set("notes", "");
  formData.set("customFields", "{}");
  return formData;
}

function preferenceFormData() {
  const formData = new FormData();
  formData.set("catId", "00000000-0000-4000-8000-000000000101");
  formData.set("itemId", "00000000-0000-4000-8000-000000000201");
  formData.set("rating", "5");
  formData.set("preferenceLabel", "love");
  formData.set("reactionTags", "");
  formData.set("suspectedProblem", "");
  formData.set("lastObservedAt", "");
  formData.set("notes", "");
  return formData;
}
