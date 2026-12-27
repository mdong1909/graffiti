import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { estateMembers, users } from "../../../db/schema/index";

/**
 * Switches a person's account back on and gives them the membership and role they had.
 */
export const restoreMembership = async ({ userId }: { userId: number }) => {
  await db.transaction(async (tx) => {
    await tx
      .update(estateMembers)
      .set({
        endedAt: null,
      })
      .where(eq(estateMembers.userId, userId));

    await tx
      .update(users)
      .set({
        banned: false,
        banReason: null,
        banExpires: null,
      })
      .where(eq(users.id, userId));
  });
};
