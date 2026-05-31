import { and, asc, eq, isNull } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { db } from "@/db/client";
import { householdMembers, households } from "@/db/schema";
import {
  ACTIVE_HOUSEHOLD_COOKIE,
  filterActiveHouseholdMemberships,
  selectActiveHousehold,
  type HouseholdMembershipOption,
} from "@/lib/active-household";
import { auth } from "@/lib/auth";
import type { HouseholdRole } from "@/lib/permissions";

export type UserContext = {
  user: {
    id: string;
    email: string;
    name: string;
    image?: string | null;
  };
  household: {
    id: string;
    name: string;
    timezone: string;
    expirationWarningDays: number;
  };
  role: HouseholdRole;
  availableHouseholds: HouseholdMembershipOption[];
};

export async function getUserContext(): Promise<UserContext | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) return null;

  const membershipRows = await db
    .select({
      householdId: householdMembers.householdId,
      role: householdMembers.role,
      householdName: households.name,
      timezone: households.timezone,
      expirationWarningDays: households.expirationWarningDays,
      archivedAt: households.archivedAt,
    })
    .from(householdMembers)
    .innerJoin(households, eq(householdMembers.householdId, households.id))
    .where(and(eq(householdMembers.userId, session.user.id), isNull(households.archivedAt)))
    .orderBy(asc(householdMembers.createdAt), asc(households.name));

  const requestedHouseholdId = (await cookies()).get(ACTIVE_HOUSEHOLD_COOKIE)?.value;
  const memberships = filterActiveHouseholdMemberships(membershipRows);
  const membership = selectActiveHousehold(memberships, requestedHouseholdId);
  if (!membership) return null;

  return {
    user: {
      id: session.user.id,
      email: session.user.email,
      name: session.user.name,
      image: session.user.image,
    },
    household: {
      id: membership.householdId,
      name: membership.householdName,
      timezone: membership.timezone,
      expirationWarningDays: membership.expirationWarningDays,
    },
    role: membership.role,
    availableHouseholds: memberships,
  };
}

export async function requireUserContext() {
  const context = await getUserContext();
  if (!context) {
    redirect("/login");
  }
  return context;
}
