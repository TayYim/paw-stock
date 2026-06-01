import { describe, expect, it } from "vitest";

import { mergeStoredCustomFieldValues, validateCustomFields } from "@/lib/custom-fields";

describe("custom field validation", () => {
  const definitions = [
    definition("allergy", "过敏源", "text", true),
    definition("price", "价格", "number", false),
    definition("checkup", "体检日期", "date", false),
    definition("rx", "是否处方", "boolean", false),
    definition("protein", "蛋白来源", "select", false, ["鸡", "鱼"]),
    definition("tags", "标签", "multi_select", false, ["试吃", "常备"]),
    definition("score", "评分", "rating", false),
  ];

  it("accepts values matching active field definitions", () => {
    expect(
      validateCustomFields(definitions, {
        allergy: "鸡肉",
        price: "19.8",
        checkup: "2026-05-31",
        rx: true,
        protein: "鸡",
        tags: ["试吃", "常备"],
        score: 5,
      }),
    ).toEqual({
      ok: true,
      data: {
        allergy: "鸡肉",
        price: 19.8,
        checkup: "2026-05-31",
        rx: true,
        protein: "鸡",
        tags: ["试吃", "常备"],
        score: 5,
      },
    });
  });

  it("rejects missing required fields and wrong field types", () => {
    const result = validateCustomFields(definitions, {
      price: "bad",
      protein: "牛",
      tags: ["常备", "未知"],
      score: 6,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toEqual({
        allergy: "过敏源为必填项",
        price: "价格必须是数字",
        protein: "蛋白来源必须是可选项之一",
        tags: "标签包含无效选项",
        score: "评分必须是 1-5",
      });
    }
  });

  it("rejects impossible date values instead of accepting date-shaped strings", () => {
    const result = validateCustomFields([definition("checkup", "体检日期", "date", false)], {
      checkup: "2026-02-30",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toEqual({
        checkup: "体检日期必须是日期",
      });
    }
  });

  it("validates rating fields against configured range and step", () => {
    const result = validateCustomFields(
      [
        {
          ...definition("score", "适口性", "rating", false),
          options: { min: 0, max: 10, step: 0.5 },
        },
      ],
      { score: "7.5" },
    );

    expect(result).toEqual({
      ok: true,
      data: { score: 7.5 },
    });

    const invalid = validateCustomFields(
      [
        {
          ...definition("score", "适口性", "rating", false),
          options: { min: 0, max: 10, step: 0.5 },
        },
      ],
      { score: "7.25" },
    );

    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.errors).toEqual({
        score: "适口性必须是 0-10，步长 0.5",
      });
    }
  });

  it("treats empty arrays as missing for required multi-select fields", () => {
    const result = validateCustomFields(
      [definition("tags", "标签", "multi_select", true, ["试吃", "常备"])],
      { tags: [] },
    );

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toEqual({
        tags: "标签为必填项",
      });
    }
  });

  it("does not validate inactive definitions and preserves historical values", () => {
    const result = validateCustomFields(
      [definition("old", "旧字段", "text", true, [], false)],
      { old: "", historical: "保留" },
    );

    expect(result).toEqual({
      ok: true,
      data: { old: "", historical: "保留" },
    });
  });

  it("merges edits without losing inactive or retired stored fields", () => {
    const merged = mergeStoredCustomFieldValues(
      [
        definition("activeText", "当前字段", "text", false),
        definition("inactiveText", "停用字段", "text", false, [], false),
      ],
      { activeText: "新值", submittedOnlyInactive: "忽略" },
      {
        activeText: "旧值",
        inactiveText: "历史值",
        retiredKey: "已删除定义的历史值",
      },
    );

    expect(merged).toEqual({
      activeText: "新值",
      inactiveText: "历史值",
      retiredKey: "已删除定义的历史值",
    });
  });

  it("lets an edit clear an optional active field while preserving inactive stored fields", () => {
    const merged = mergeStoredCustomFieldValues(
      [
        definition("activeText", "当前字段", "text", false),
        definition("inactiveText", "停用字段", "text", false, [], false),
      ],
      {},
      {
        activeText: "旧值",
        inactiveText: "历史值",
      },
    );

    expect(merged).toEqual({
      inactiveText: "历史值",
    });
  });
});

function definition(
  key: string,
  label: string,
  fieldType:
    | "text"
    | "number"
    | "date"
    | "boolean"
    | "select"
    | "multi_select"
    | "rating",
  required: boolean,
  choices: string[] = [],
  active = true,
) {
  return {
    key,
    label,
    fieldType,
    required,
    active,
    options: choices.length > 0 ? { choices } : null,
  };
}
