import { describe, expect, it, vi } from "vitest";

vi.mock("@/db/client", () => ({ db: {} }));
vi.mock("@/lib/session", () => ({
  requireUserContext: vi.fn(),
}));

import {
  filterCatListItems,
  groupCatPreferenceSections,
  normalizeCatListFilters,
  type CatListItem,
} from "@/server/queries/cats";

describe("cat page helpers", () => {
  it("normalizes q search params from route values", () => {
    expect(normalizeCatListFilters({ q: "  年糕  " })).toEqual({ q: "年糕" });
    expect(normalizeCatListFilters({ q: ["  栗子  ", "豆包"] })).toEqual({ q: "栗子" });
    expect(normalizeCatListFilters({})).toEqual({ q: "" });
  });

  it("searches cats by profile, custom fields, and latest health summary", () => {
    const cats = [
      cat({
        id: "momo",
        name: "年糕",
        medicalSummary: "鸡肉过敏",
        customFields: { coatColor: "橘白" },
        latestHealthEvent: {
          id: "health-1",
          catId: "momo",
          eventType: "vomit",
          severity: "low",
          occurredAt: new Date("2026-05-30T08:00:00Z"),
          title: "早餐后呕吐一次",
          description: "精神正常",
          treatment: null,
        },
      }),
      cat({
        id: "lizi",
        name: "栗子",
        notes: "喜欢窗台",
        customFields: { coatColor: "玳瑁" },
        latestHealthEvent: null,
      }),
    ];

    expect(filterCatListItems(cats, { q: "过敏" }).map((entry) => entry.id)).toEqual(["momo"]);
    expect(filterCatListItems(cats, { q: "玳瑁" }).map((entry) => entry.id)).toEqual(["lizi"]);
    expect(filterCatListItems(cats, { q: "呕吐" }).map((entry) => entry.id)).toEqual(["momo"]);
  });

  it("groups preferences with problem records first, then liked and disliked records", () => {
    const groups = groupCatPreferenceSections([
      preference("love"),
      preference("dislike"),
      preference("like", true),
      preference("neutral"),
      preference("refuse"),
    ]);

    expect(groups.problem).toHaveLength(1);
    expect(groups.liked).toHaveLength(1);
    expect(groups.disliked).toHaveLength(2);
    expect(groups.other).toHaveLength(1);
  });
});

function cat(overrides: Partial<CatListItem>): CatListItem {
  return {
    id: "cat",
    name: "猫咪",
    photoPath: null,
    birthDate: null,
    sex: "unknown",
    neutered: null,
    weightKg: null,
    currentStatus: "normal",
    medicalSummary: null,
    notes: null,
    customFields: {},
    latestHealthEvent: null,
    ...overrides,
  };
}

function preference(preferenceLabel: string, suspectedProblem = false) {
  return {
    preferenceLabel,
    suspectedProblem,
  };
}
