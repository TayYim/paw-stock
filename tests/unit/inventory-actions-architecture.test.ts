import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const projectRoot = process.cwd();

const expectedModules = [
  {
    file: "src/server/actions/inventory-catalog.ts",
    exports: [
      "createCategoryAction",
      "updateCategoryAction",
      "updateCategoryLifecycleAction",
      "createLocationAction",
      "updateLocationAction",
      "updateLocationLifecycleAction",
      "resolveCatalogActiveState",
    ],
  },
  {
    file: "src/server/actions/inventory-items.ts",
    exports: [
      "createItemAction",
      "updateItemAction",
      "bindBarcodeAction",
      "archiveItemAction",
      "searchBarcodeForOperation",
    ],
  },
  {
    file: "src/server/actions/inventory-stock.ts",
    exports: [
      "inboundAction",
      "consumeAction",
      "discardLotAction",
      "adjustLotAction",
      "openLotAction",
      "latestMovementsForHousehold",
    ],
  },
];

describe("inventory action module boundaries", () => {
  it("keeps the stable inventory action import as a thin non-server barrel", () => {
    const barrel = readProjectFile("src/server/actions/inventory.ts");

    expect(barrel).not.toContain('"use server";');
    expect(barrel).toContain('from "./inventory-catalog"');
    expect(barrel).toContain('from "./inventory-items"');
    expect(barrel).toContain('from "./inventory-stock"');
    expect(barrel).not.toContain('from "@/db/client"');
    expect(barrel).not.toContain("db.");
  });

  it("groups the public inventory actions into focused server modules", () => {
    for (const actionModule of expectedModules) {
      const fullPath = join(projectRoot, actionModule.file);
      expect(existsSync(fullPath), `${actionModule.file} should exist`).toBe(true);
      const source = readFileSync(fullPath, "utf8");

      expect(source).toContain('"use server";');
      for (const exportName of actionModule.exports) {
        expect(source).toContain(`export async function ${exportName}`);
      }
    }
  });
});

function readProjectFile(path: string) {
  return readFileSync(join(projectRoot, path), "utf8");
}
