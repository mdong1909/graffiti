import { asc, ilike, or } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { subscriptionClaims } from '@graffiti/db/schema';
import type { SubscriptionClaimSchema } from '@graffiti/db/zod';
import type { FindResultResponse } from '@graffiti/lib/types/search-params';
import type { z } from 'zod';

import { adminProcedure } from '../trpc';
import {
  ZFindSubscriptionClaimsRequestSchema,
  ZFindSubscriptionClaimsResponseSchema,
} from './find-subscription-claims.types';

export const findSubscriptionClaimsRoute = adminProcedure
  .input(ZFindSubscriptionClaimsRequestSchema)
  .output(ZFindSubscriptionClaimsResponseSchema)
  .query(async ({ input }) => {
    const { query, page, perPage } = input;

    return await findSubscriptionClaims({ query, page, perPage });
  });

type FindSubscriptionClaimsOptions = {
  query?: string;
  page?: number;
  perPage?: number;
};

export const findSubscriptionClaims = async ({ query, page = 1, perPage = 50 }: FindSubscriptionClaimsOptions) => {
  const where = query
    ? or(ilike(subscriptionClaims.id, `%${query}%`), ilike(subscriptionClaims.name, `%${query}%`))
    : undefined;

  const [data, count] = await Promise.all([
    db.query.subscriptionClaims.findMany({
      where,
      offset: Math.max(page - 1, 0) * perPage,
      limit: perPage,
      orderBy: asc(subscriptionClaims.name),
    }),
    db.$count(subscriptionClaims, where),
  ]);

  return {
    data,
    count,
    currentPage: Math.max(page, 1),
    perPage,
    totalPages: Math.ceil(count / perPage),
  } satisfies FindResultResponse<Array<z.infer<typeof SubscriptionClaimSchema>>>;
};
