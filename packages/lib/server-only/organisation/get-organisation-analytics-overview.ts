import { db } from '@graffiti/db';
import { DocumentStatus } from '@graffiti/db/enums';
import { teams } from '@graffiti/db/schema';
import type {
  TGetOrganisationAnalyticsOverviewRequest,
  TGetOrganisationAnalyticsOverviewResponse,
} from '@graffiti/trpc/server/organisation-router/get-organisation-analytics.types';
import { and, eq, gte, lt } from 'drizzle-orm';

import { AppError, AppErrorCode } from '../../errors/app-error';
import { resolveTeamAnalyticsRange } from '../../utils/team-analytics-range';
import {
  buildFirstSentCtes,
  calculateTeamAnalyticsCompletionRate,
  countDistinctWhere,
  countWhere,
  toTeamAnalyticsCount,
} from '../team/get-team-analytics-scope';
import { getOrganisationAnalyticsScope } from './get-organisation-analytics-scope';

export type GetOrganisationAnalyticsOverviewOptions = TGetOrganisationAnalyticsOverviewRequest & {
  userId: number;
};

/**
 * Headline organisation analytics: documents sent, completion rate and team
 * activity for the requested window and the window immediately before it.
 *
 * A document counts as "sent" in a window when its first DOCUMENT_SENT audit log
 * falls inside that window.
 */
export const getOrganisationAnalyticsOverview = async ({
  userId,
  organisationId,
  range,
  from,
  to,
  timezone,
}: GetOrganisationAnalyticsOverviewOptions): Promise<TGetOrganisationAnalyticsOverviewResponse> => {
  const scope = await getOrganisationAnalyticsScope({ organisationId, userId });
  const resolvedRange = resolveTeamAnalyticsRange({ range, from, to, timezone });

  const { start, end, previousStart, previousEnd } = resolvedRange;

  const teamCount = await db.$count(teams, eq(teams.organisationId, scope.organisationId));

  const { scopedEnvelopes, firstSent } = buildFirstSentCtes({
    envelopeScope: scope.envelopeScope,
    sentFrom: previousStart,
    sentTo: end,
  });

  const inCurrentWindow = and(gte(firstSent.sentAt, start), lt(firstSent.sentAt, end));
  const inPreviousWindow = and(gte(firstSent.sentAt, previousStart), lt(firstSent.sentAt, previousEnd));
  const isCompleted = eq(scopedEnvelopes.status, DocumentStatus.COMPLETED);

  const [row] = await db
    .with(scopedEnvelopes, firstSent)
    .select({
      sentCurrent: countWhere(inCurrentWindow),
      sentPrevious: countWhere(inPreviousWindow),
      completedCurrent: countWhere(and(inCurrentWindow, isCompleted)),
      completedPrevious: countWhere(and(inPreviousWindow, isCompleted)),
      activeTeams: countDistinctWhere(scopedEnvelopes.teamId, inCurrentWindow),
    })
    .from(firstSent)
    .innerJoin(scopedEnvelopes, eq(scopedEnvelopes.id, firstSent.envelopeId));

  if (!row) {
    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: 'Analytics overview query returned no result',
    });
  }

  const sentCurrent = toTeamAnalyticsCount(row.sentCurrent);
  const sentPrevious = toTeamAnalyticsCount(row.sentPrevious);
  const completedCurrent = toTeamAnalyticsCount(row.completedCurrent);
  const completedPrevious = toTeamAnalyticsCount(row.completedPrevious);

  return {
    range: resolvedRange,
    sent: {
      current: sentCurrent,
      previous: sentPrevious,
    },
    completionRate: {
      completed: completedCurrent,
      sent: sentCurrent,
      rate: calculateTeamAnalyticsCompletionRate({ completed: completedCurrent, sent: sentCurrent }),
      previousRate: calculateTeamAnalyticsCompletionRate({ completed: completedPrevious, sent: sentPrevious }),
    },
    teams: {
      total: teamCount,
      active: toTeamAnalyticsCount(row.activeTeams),
    },
  };
};
