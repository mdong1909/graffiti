import { eq } from "drizzle-orm";

import { db } from "@graffiti/db";
import { subscriptionClaims } from "@graffiti/db/schema";

import { AppError, AppErrorCode } from "../../errors/app-error";
import { jobs } from "../../jobs/client";
import type { TSubscriptionClaimData } from "../../types/admin/subscription-claim";
import type { TClaimFlags } from "../../types/subscription";
import { ZClaimFlagsSchema } from "../../types/subscription";

type UpdateSubscriptionClaimOptions = {
  id: string;
  data: TSubscriptionClaimData;
};

/**
 * Updates a subscription claim, and backports the flags it newly enables to the teams created from it.
 */
export const updateSubscriptionClaim = async ({ id, data }: UpdateSubscriptionClaimOptions) => {
  const existingClaim = await db.query.subscriptionClaims.findFirst({
    where: eq(subscriptionClaims.id, id),
  });

  if (!existingClaim) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Subscription claim not found",
    });
  }

  const newlyEnabledFlags = getNewTruthyFlags(existingClaim.flags, data.flags);

  const [claim] = await db
    .update(subscriptionClaims)
    .set(data)
    .where(eq(subscriptionClaims.id, id))
    .returning();

  if (Object.keys(newlyEnabledFlags).length > 0) {
    await jobs.triggerJob({
      name: "internal.backport-subscription-claims",
      payload: {
        subscriptionClaimId: id,
        flags: newlyEnabledFlags,
      },
    });
  }

  return claim;
};

const getNewTruthyFlags = (a: Partial<TClaimFlags>, b: Partial<TClaimFlags>) => {
  const flags: { [key in keyof TClaimFlags]?: true } = {};

  for (const key of ZClaimFlagsSchema.keyof().options) {
    if (b[key] === true && a[key] !== true) {
      flags[key] = true;
    }
  }

  return flags;
};
