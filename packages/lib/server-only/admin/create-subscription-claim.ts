import { db } from "@graffiti/db";
import { subscriptionClaims } from "@graffiti/db/schema";

import type { TSubscriptionClaimData } from "../../types/admin/subscription-claim";

export const createSubscriptionClaim = async ({
  name,
  memberCount,
  envelopeItemCount,
  recipientCount,
  envelopeContentCount,
  envelopeContentImageCount,
  flags,
  documentRateLimits,
  documentQuota,
  emailRateLimits,
  emailQuota,
  apiRateLimits,
  apiQuota,
}: TSubscriptionClaimData) => {
  const [claim] = await db
    .insert(subscriptionClaims)
    .values({
      name,
      envelopeItemCount,
      recipientCount,
      envelopeContentCount,
      envelopeContentImageCount,
      memberCount,
      flags,
      documentRateLimits,
      documentQuota,
      emailRateLimits,
      emailQuota,
      apiRateLimits,
      apiQuota,
    })
    .returning();

  return claim;
};
