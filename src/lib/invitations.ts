import { and, eq, gt, isNull } from "drizzle-orm";
import { APIError } from "better-auth/api";

import { db } from "@/db/client";
import { householdMembers, invitations } from "@/db/schema";

export const invitationSignupErrorMessage = "邀请码无效、已使用或已过期";

export async function assertInvitationCanBeUsed(invitationCode: string) {
  const [invitation] = await db
    .select({ id: invitations.id })
    .from(invitations)
    .where(
      and(
        eq(invitations.code, invitationCode),
        isNull(invitations.usedAt),
        gt(invitations.expiresAt, new Date()),
      ),
    )
    .limit(1);

  if (!invitation) {
    throw invitationSignupError();
  }
}

export async function acceptInvitationForUser(invitationCode: string, userId: string) {
  await db.transaction(async (tx) => {
    const [usedInvitation] = await tx
      .update(invitations)
      .set({
        usedAt: new Date(),
        usedByUserId: userId,
      })
      .where(
        and(
          eq(invitations.code, invitationCode),
          isNull(invitations.usedAt),
          gt(invitations.expiresAt, new Date()),
        ),
      )
      .returning();

    if (!usedInvitation) {
      throw invitationSignupError();
    }

    await tx.insert(householdMembers).values({
      householdId: usedInvitation.householdId,
      userId,
      role: usedInvitation.role,
    });
  });
}

function invitationSignupError() {
  return new APIError("BAD_REQUEST", {
    message: invitationSignupErrorMessage,
  });
}
