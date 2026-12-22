import { eq } from "drizzle-orm";

import { db } from "@graffiti/db";
import { subscriptionClaims } from "@graffiti/db/schema";

import { AppError, AppErrorCode } from "../../errors/app-error";

type DeleteSubscriptionClaimOptions = {
  id: string;
};

export const deleteSubscriptionClaim = async ({ id }: DeleteSubscriptionClaimOptions) => {
  const existingClaim = await db.query.subscriptionClaims.findFirst({
    where: eq(subscriptionClaims.id, id),
  });

  if (!existingClaim) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Subscription claim not found",
    });
  }

  if (existingClaim.locked) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Cannot delete locked subscription claim",
    });
  }

  await db.delete(subscriptionClaims).where(eq(subscriptionClaims.id, id));
};
