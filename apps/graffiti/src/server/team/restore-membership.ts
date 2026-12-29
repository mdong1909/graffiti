import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq, isNotNull } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { estateMembers, users } from "../../../db/schema/index";

/**
 * Switches a person's account back on and gives them the membership and role they had. A contractor comes back by an
 * invite from their vendor's page, which looks at what they may see again.
 */
export const restoreMembership = async ({ userId }: { userId: number }) => {
  await db.transaction(async (tx) => {
    const [contractor] = await tx
      .select({
        id: estateMembers.id,
      })
      .from(estateMembers)
      .where(and(eq(estateMembers.userId, userId), isNotNull(estateMembers.vendorId)))
      .limit(1);

    if (contractor) {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "A contractor comes back by an invite",
        userMessage: "They worked for a vendor. Invite them from the vendor’s page instead.",
      });
    }

    await tx
      .update(estateMembers)
      .set({
        endedAt: null,
      })
      .where(eq(estateMembers.userId, userId));
    await switchAccountOn(tx, userId);
  });
};

export const switchAccountOn = async (tx: Tx, userId: number) => {
  await tx
    .update(users)
    .set({
      banned: false,
      banReason: null,
      banExpires: null,
    })
    .where(eq(users.id, userId));
};
