import type { HouseholdRole } from "@/lib/permissions";

export const ACTIVE_HOUSEHOLD_COOKIE = "paw_stock_active_household_id";

export type HouseholdMembershipOption = {
  householdId: string;
  householdName: string;
  timezone: string;
  expirationWarningDays: number;
  role: HouseholdRole;
};

export type HouseholdMembershipRow = HouseholdMembershipOption & {
  archivedAt?: Date | string | null;
};

export function filterActiveHouseholdMemberships(memberships: HouseholdMembershipRow[]) {
  return memberships
    .filter((membership) => !membership.archivedAt)
    .map((membership) => ({
      householdId: membership.householdId,
      householdName: membership.householdName,
      timezone: membership.timezone,
      expirationWarningDays: membership.expirationWarningDays,
      role: membership.role,
    }));
}

export function selectActiveHousehold(
  memberships: HouseholdMembershipOption[],
  requestedHouseholdId?: string,
) {
  if (memberships.length === 0) return null;
  if (requestedHouseholdId) {
    const requested = memberships.find(
      (membership) => membership.householdId === requestedHouseholdId,
    );
    if (requested) return requested;
  }
  return memberships[0];
}

export function safeActiveHouseholdRedirect(value: unknown) {
  if (typeof value !== "string") return "/app";
  if (value.startsWith("//")) return "/app";
  if (value !== "/app" && !value.startsWith("/app/")) return "/app";
  return value;
}
