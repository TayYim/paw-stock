import { db } from "@/db/client";
import { householdMembers, households } from "@/db/schema";

export async function createHouseholdForDirectSignup(userId: string) {
  await db.transaction(async (tx) => {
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
