import { describe, expect, it } from "vitest";

import {
  EXPORT_TABLE_NAMES,
  parseExportRequest,
  toCsv,
  type ExportData,
} from "@/app/api/export/helpers";
import { can } from "@/lib/permissions";

describe("export API helpers", () => {
  it("limits export permission to owner and admin roles", () => {
    expect(can("owner", "export:run")).toBe(true);
    expect(can("admin", "export:run")).toBe(true);
    expect(can("member", "export:run")).toBe(false);
    expect(can("viewer", "export:run")).toBe(false);
  });

  it("accepts json and csv formats with known export tables only", () => {
    expect(parseExportRequest(new URLSearchParams("format=json"))).toEqual({
      ok: true,
      format: "json",
      table: null,
    });
    expect(parseExportRequest(new URLSearchParams("format=csv&table=cats"))).toEqual({
      ok: true,
      format: "csv",
      table: "cats",
    });
    expect(parseExportRequest(new URLSearchParams("format=pdf"))).toEqual({
      ok: false,
      error: "仅支持 JSON 或 CSV 导出",
    });
    expect(parseExportRequest(new URLSearchParams("format=csv&table=users"))).toEqual({
      ok: false,
      error: "不支持导出该数据表",
    });
  });

  it("serializes all required tables to a safe CSV bundle", () => {
    const emptyData = Object.fromEntries(EXPORT_TABLE_NAMES.map((table) => [table, []]));
    const data: ExportData = {
      ...emptyData,
      cats: [
        {
          id: "cat-1",
          name: "Momo, the tester",
          notes: 'likes "salmon"',
          customFields: { coat: "black" },
        },
      ],
      items: [
        {
          id: "item-1",
          name: "主食罐",
          active: true,
        },
      ],
    };

    expect(toCsv(data)).toBe(
      [
        "table,id,name,notes,customFields,active",
        'cats,cat-1,"Momo, the tester","likes ""salmon""","{""coat"":""black""}",',
        "items,item-1,主食罐,,,true",
      ].join("\n"),
    );
  });
});
