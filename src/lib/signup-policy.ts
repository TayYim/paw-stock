import { count } from "drizzle-orm";
import { APIError } from "better-auth/api";

import { db } from "@/db/client";
import { householdMembers } from "@/db/schema";

export const invitationRequiredSignupErrorMessage = "已有家庭空间，请输入邀请码加入家庭";

export async function assertHouseholdCreationSignupAllowed() {
  const [{ memberCount }] = await db.select({ memberCount: count() }).from(householdMembers);

  if (memberCount > 0) {
    throw new APIError("BAD_REQUEST", {
      message: invitationRequiredSignupErrorMessage,
    });
  }
}
