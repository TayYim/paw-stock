import { count, sql } from "drizzle-orm";
import { APIError } from "better-auth/api";

import { db } from "@/db/client";
import { householdMembers, households } from "@/db/schema";

export const invitationRequiredSignupErrorMessage = "已有家庭空间，请输入邀请码加入家庭";

export async function assertHouseholdCreationSignupAllowed() {
  const [{ memberCount }] = await db.select({ memberCount: count() }).from(householdMembers);

  if (memberCount > 0) {
    throw invitationRequiredSignupError();
  }
}

export async function createInitialHouseholdForUser(userId: string) {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('paw_stock_initial_household_signup'))`);
    const [{ memberCount }] = await tx.select({ memberCount: count() }).from(householdMembers);

    if (memberCount > 0) {
      throw invitationRequiredSignupError();
    }

    const [household] = await tx
      .insert(households)
      .values({
        name: "Paw Stock 家庭",
      })
      .returning({ id: households.id });

    await tx.insert(householdMembers).values({
      householdId: household.id,
      userId,
      role: "owner",
    });
  });
}

function invitationRequiredSignupError() {
  return new APIError("BAD_REQUEST", {
    message: invitationRequiredSignupErrorMessage,
  });
}
