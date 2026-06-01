import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { betterAuth } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";

import { db } from "@/db/client";
import * as dbSchema from "@/db/schema";
import { householdMembers, households } from "@/db/schema";
import { env } from "@/lib/env";
import { acceptInvitationForUser, assertInvitationCanBeUsed } from "@/lib/invitations";
import { assertHouseholdCreationSignupAllowed } from "@/lib/signup-policy";

export const auth = betterAuth({
  appName: "Paw Stock",
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.APP_URL],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: dbSchema,
  }),
  emailAndPassword: {
    enabled: true,
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email") return;
      const invitationCode = getInvitationCode(ctx.body);
      if (invitationCode) {
        await assertInvitationCanBeUsed(invitationCode);
        return;
      }

      await assertHouseholdCreationSignupAllowed();
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email") return;
      const newSession = ctx.context.newSession as
        | { user?: { id: string; email: string; name?: string | null } }
        | undefined;
      const signedUpUser = newSession?.user;
      if (!signedUpUser) return;

      const invitationCode = getInvitationCode(ctx.body);
      if (invitationCode) {
        await acceptInvitationForUser(invitationCode, signedUpUser.id);
        return;
      }

      await db.transaction(async (tx) => {
        const [household] = await tx
          .insert(households)
          .values({
            name: "Paw Stock 家庭",
          })
          .returning();

        await tx.insert(householdMembers).values({
          householdId: household.id,
          userId: signedUpUser.id,
          role: "owner",
        });
      });
    }),
  },
});

function getInvitationCode(body: unknown) {
  if (!body || typeof body !== "object" || !("invitationCode" in body)) return null;
  const code = (body as { invitationCode?: unknown }).invitationCode;
  return typeof code === "string" && code.trim().length > 0 ? code.trim() : null;
}
