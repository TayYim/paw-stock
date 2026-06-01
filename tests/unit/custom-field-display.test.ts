import { describe, expect, it } from "vitest";

import { getCustomFieldDisplayEntries } from "@/lib/custom-field-display";

describe("custom field display entries", () => {
  it("keeps historical field keys distinguishable when definitions are missing", () => {
    expect(
      getCustomFieldDisplayEntries([{ key: "known", label: "已知字段" }], {
        known: "保留",
        old_price: "19.8",
        legacy_source: "网购",
      }),
    ).toEqual([
      { key: "known", label: "已知字段", value: "保留" },
      { key: "old_price", label: "历史字段（old_price）", value: "19.8" },
      { key: "legacy_source", label: "历史字段（legacy_source）", value: "网购" },
    ]);
  });
});
