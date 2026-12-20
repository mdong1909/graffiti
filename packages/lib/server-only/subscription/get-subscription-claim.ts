import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { subscriptionClaims } from '@graffiti/db/schema';
import type { SubscriptionClaim } from '@graffiti/db/types';

import { AppError, AppErrorCode } from '../../errors/app-error';

export const getSubscriptionClaim = async (
  claimId: string,
): Promise<Omit<SubscriptionClaim, 'createdAt' | 'updatedAt'>> => {
  const subscriptionClaim = await db.query.subscriptionClaims.findFirst({
    where: eq(subscriptionClaims.id, claimId),
  });

  if (!subscriptionClaim) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: `Subscription claim ${claimId} not found`,
    });
  }

  return subscriptionClaim;
};
