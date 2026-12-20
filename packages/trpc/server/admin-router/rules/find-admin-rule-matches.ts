import { and, desc, eq, exists, gte, ilike, or, sql } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { adminRuleMatches, users } from '@graffiti/db/schema';
import type { FindResultResponse } from '@graffiti/lib/types/search-params';
import { DateTime } from 'luxon';
import { match } from 'ts-pattern';

import { adminProcedure } from '../../trpc';
import {
  ZFindAdminRuleMatchesRequestSchema,
  ZFindAdminRuleMatchesResponseSchema,
} from './find-admin-rule-matches.types';
import type { TAdminRuleMatchPeriod } from './find-admin-rule-matches.types';

export const findAdminRuleMatchesRoute = adminProcedure
  .input(ZFindAdminRuleMatchesRequestSchema)
  .output(ZFindAdminRuleMatchesResponseSchema)
  .query(async ({ input }) => {
    const { ruleId, trigger, mode, period, blockedOnly, query, page = 1, perPage = 20 } = input;

    const buildWhere = (
      adminRuleMatch: Pick<
        typeof adminRuleMatches,
        'ruleId' | 'trigger' | 'mode' | 'createdAt' | 'actorUserId' | 'actionsRun'
      >,
    ) =>
      and(
        ruleId ? eq(adminRuleMatch.ruleId, ruleId) : undefined,
        trigger ? eq(adminRuleMatch.trigger, trigger) : undefined,
        mode ? eq(adminRuleMatch.mode, mode) : undefined,
        period ? gte(adminRuleMatch.createdAt, getPeriodStart(period)) : undefined,
        query
          ? exists(
              db
                .select({ id: users.id })
                .from(users)
                .where(
                  and(
                    eq(users.id, adminRuleMatch.actorUserId),
                    or(ilike(users.email, `%${query}%`), ilike(users.name, `%${query}%`)),
                  ),
                ),
            )
          : undefined,
        // A block is a match whose block_event action ran. Only enforced rules run actions, so this
        // already excludes monitor matches, and it narrows the mode filter rather than replacing it.
        blockedOnly
          ? sql`${adminRuleMatch.actionsRun} @> ${JSON.stringify([{ type: 'block_event', status: 'ran' }])}::jsonb`
          : undefined,
      );

    const [data, count] = await Promise.all([
      db.query.adminRuleMatches.findMany({
        where: (adminRuleMatch) => buildWhere(adminRuleMatch),
        offset: Math.max(page - 1, 0) * perPage,
        limit: perPage,
        orderBy: desc(adminRuleMatches.createdAt),
        // Leaves out the event snapshot, which holds personal data the list never shows.
        columns: {
          id: true,
          createdAt: true,
          mode: true,
          trigger: true,
          actionsRun: true,
        },
        with: {
          rule: {
            columns: {
              id: true,
              name: true,
            },
          },
          actorUser: {
            columns: {
              id: true,
              email: true,
              name: true,
            },
          },
        },
      }),
      db.$count(adminRuleMatches, buildWhere(adminRuleMatches)),
    ]);

    return {
      data,
      count,
      currentPage: Math.max(page, 1),
      perPage,
      totalPages: Math.ceil(count / perPage),
    } satisfies FindResultResponse<typeof data>;
  });

const getPeriodStart = (period: TAdminRuleMatchPeriod) =>
  match(period)
    .with('24h', () => DateTime.now().minus({ hours: 24 }))
    .with('7d', () => DateTime.now().minus({ days: 7 }))
    .with('30d', () => DateTime.now().minus({ days: 30 }))
    .exhaustive()
    .toJSDate();
