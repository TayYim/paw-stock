import { describe, expect, it } from "vitest";

import {
  filterActiveHouseholdMemberships,
  safeActiveHouseholdRedirect,
  selectActiveHousehold,
  type HouseholdMembershipOption,
} from "@/lib/active-household";

const memberships: HouseholdMembershipOption[] = [
  {
    householdId: "00000000-0000-4000-8000-000000000001",
    householdName: "A 家庭",
    timezone: "Asia/Tokyo",
    expirationWarningDays: 30,
    role: "owner",
  },
  {
    householdId: "00000000-0000-4000-8000-000000000002",
    householdName: "B 家庭",
    timezone: "Asia/Shanghai",
    expirationWarningDays: 45,
    role: "member",
  },
];

describe("active household selection", () => {
  it("selects a requested household only when the user has that membership", () => {
    expect(selectActiveHousehold(memberships, memberships[1].householdId)).toBe(memberships[1]);
  });

  it("falls back to the first available membership for missing or invalid requests", () => {
    expect(selectActiveHousehold(memberships, undefined)).toBe(memberships[0]);
    expect(selectActiveHousehold(memberships, "00000000-0000-4000-8000-000000000099")).toBe(
      memberships[0],
    );
  });

  it("excludes archived households before active household selection", () => {
    const activeMemberships = filterActiveHouseholdMemberships([
      { ...memberships[0], archivedAt: new Date("2026-06-01T00:00:00.000Z") },
      { ...memberships[1], archivedAt: null },
    ]);

    expect(activeMemberships).toEqual([memberships[1]]);
    expect(selectActiveHousehold(activeMemberships, memberships[0].householdId)).toEqual(
      memberships[1],
    );
  });

  it("allows redirects only inside the authenticated app", () => {
    expect(safeActiveHouseholdRedirect("/app/settings")).toBe("/app/settings");
    expect(safeActiveHouseholdRedirect("/login")).toBe("/app");
    expect(safeActiveHouseholdRedirect("/application")).toBe("/app");
    expect(safeActiveHouseholdRedirect("https://example.test/app")).toBe("/app");
  });
});
