import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { subscriptionClaims } from '@graffiti/db/schema';
import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { jobsClient } from '@graffiti/lib/jobs/client';
import type { TClaimFlags } from '@graffiti/lib/types/subscription';

import { ZClaimFlagsSchema } from '@graffiti/lib/types/subscription';
import { adminProcedure } from '../trpc';
import {
  ZUpdateSubscriptionClaimRequestSchema,
  ZUpdateSubscriptionClaimResponseSchema,
} from './update-subscription-claim.types';

export const updateSubscriptionClaimRoute = adminProcedure
  .input(ZUpdateSubscriptionClaimRequestSchema)
  .output(ZUpdateSubscriptionClaimResponseSchema)
  .mutation(async ({ input, ctx }) => {
    const { id, data } = input;

    ctx.logger.info({
      input,
    });

    const existingClaim = await db.query.subscriptionClaims.findFirst({
      where: eq(subscriptionClaims.id, id),
    });

    if (!existingClaim) {
      throw new AppError(AppErrorCode.NOT_FOUND, { message: 'Subscription claim not found' });
    }

    const newlyEnabledFlags = getNewTruthyFlags(existingClaim.flags, data.flags);

    await db.update(subscriptionClaims).set(data).where(eq(subscriptionClaims.id, id));

    if (Object.keys(newlyEnabledFlags).length > 0) {
      await jobsClient.triggerJob({
        name: 'internal.backport-subscription-claims',
        payload: {
          subscriptionClaimId: id,
          flags: newlyEnabledFlags,
        },
      });
    }
  });

function getNewTruthyFlags(a: Partial<TClaimFlags>, b: Partial<TClaimFlags>) {
  const flags: { [key in keyof TClaimFlags]?: true } = {};

  for (const key of ZClaimFlagsSchema.keyof().options) {
    if (b[key] === true && a[key] !== true) {
      flags[key] = true;
    }
  }

  return flags;
}
