import { describe, expect, it } from "vitest";

import { resolveCatalogActiveState } from "@/server/actions/inventory";

describe("category and location lifecycle state", () => {
  it.each([
    ["activate", true],
    ["deactivate", false],
    ["archive", false],
  ] as const)("maps %s intent to active=%s", async (intent, expected) => {
    await expect(resolveCatalogActiveState(intent)).resolves.toBe(expected);
  });

  it("rejects unknown lifecycle intents", async () => {
    await expect(resolveCatalogActiveState("delete")).rejects.toThrow("无效的状态操作");
  });
});
