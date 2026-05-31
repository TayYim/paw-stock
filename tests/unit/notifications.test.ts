import { describe, expect, it, vi } from "vitest";

vi.mock("@/db/client", () => ({ db: {} }));
vi.mock("@/lib/session", () => ({
  requireUserContext: vi.fn(),
}));

import {
  filterNotificationsByReadState,
  getNotificationRelatedTarget,
  normalizeNotificationFilter,
  type NotificationRelatedLookup,
} from "@/server/queries/settings";

describe("notification page helpers", () => {
  it("normalizes and applies read-state filters", () => {
    const unread = { id: "unread", readAt: null };
    const read = { id: "read", readAt: new Date("2026-06-01T00:00:00Z") };

    expect(normalizeNotificationFilter({ filter: "unread" })).toBe("unread");
    expect(normalizeNotificationFilter({ filter: ["read"] })).toBe("read");
    expect(normalizeNotificationFilter({ filter: "archived" })).toBe("all");
    expect(normalizeNotificationFilter()).toBe("all");

    expect(filterNotificationsByReadState([unread, read], "all").map((entry) => entry.id)).toEqual([
      "unread",
      "read",
    ]);
    expect(filterNotificationsByReadState([unread, read], "unread").map((entry) => entry.id)).toEqual([
      "unread",
    ]);
    expect(filterNotificationsByReadState([unread, read], "read").map((entry) => entry.id)).toEqual([
      "read",
    ]);
  });

  it("builds related links only for verified household entities", () => {
    const lookup: NotificationRelatedLookup = {
      itemIds: new Set(["00000000-0000-4000-8000-000000000001"]),
      stockLotItemIds: new Map([
        ["00000000-0000-4000-8000-000000000002", "00000000-0000-4000-8000-000000000003"],
      ]),
      catIds: new Set(["00000000-0000-4000-8000-000000000004"]),
      healthEventCatIds: new Map([
        ["00000000-0000-4000-8000-000000000005", "00000000-0000-4000-8000-000000000006"],
      ]),
    };

    expect(
      getNotificationRelatedTarget(
        {
          relatedEntityType: "item",
          relatedEntityId: "00000000-0000-4000-8000-000000000001",
        },
        lookup,
      ),
    ).toEqual({
      href: "/app/items/00000000-0000-4000-8000-000000000001",
      label: "查看物品",
    });

    expect(
      getNotificationRelatedTarget(
        {
          relatedEntityType: "stock_lot",
          relatedEntityId: "00000000-0000-4000-8000-000000000002",
        },
        lookup,
      ),
    ).toEqual({
      href: "/app/items/00000000-0000-4000-8000-000000000003",
      label: "查看相关物品",
    });

    expect(
      getNotificationRelatedTarget(
        {
          relatedEntityType: "cat",
          relatedEntityId: "00000000-0000-4000-8000-000000000004",
        },
        lookup,
      ),
    ).toEqual({
      href: "/app/cats/00000000-0000-4000-8000-000000000004",
      label: "查看猫咪",
    });

    expect(
      getNotificationRelatedTarget(
        {
          relatedEntityType: "health_event",
          relatedEntityId: "00000000-0000-4000-8000-000000000005",
        },
        lookup,
      ),
    ).toEqual({
      href: "/app/cats/00000000-0000-4000-8000-000000000006",
      label: "查看健康记录",
    });

    expect(
      getNotificationRelatedTarget(
        {
          relatedEntityType: "item",
          relatedEntityId: "00000000-0000-4000-8000-000000000099",
        },
        lookup,
      ),
    ).toBeNull();
    expect(getNotificationRelatedTarget({ relatedEntityType: null, relatedEntityId: null }, lookup)).toBeNull();
  });
});
