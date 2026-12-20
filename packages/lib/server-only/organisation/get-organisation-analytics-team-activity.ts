import { db } from '@graffiti/db';
import { DocumentStatus } from '@graffiti/db/enums';
import { documentAuditLogs } from '@graffiti/db/schema';
import type {
  TGetOrganisationAnalyticsTeamActivityRequest,
  TGetOrganisationAnalyticsTeamActivityResponse,
} from '@graffiti/trpc/server/organisation-router/get-organisation-analytics.types';
import { eq, sql } from 'drizzle-orm';

import { resolveTeamAnalyticsRange } from '../../utils/team-analytics-range';
import {
  buildFirstSentCtes,
  calculateTeamAnalyticsCompletionRate,
  countWhere,
  toTeamAnalyticsCount,
} from '../team/get-team-analytics-scope';
import { getOrganisationAnalyticsScope, getOrganisationAnalyticsTeams } from './get-organisation-analytics-scope';

export type GetOrganisationAnalyticsTeamActivityOptions = TGetOrganisationAnalyticsTeamActivityRequest & {
  userId: number;
};

/**
 * Per-team activity for every team in the organisation. Teams with no activity
 * are included with zeros.
 *
 * A document counts as "sent" by a team when it belongs to the team and has a
 * DOCUMENT_SENT audit log inside the window. The app logs DOCUMENT_SENT once per
 * document, so the earliest log within the window is used as its sent time (and
 * drives "last active").
 */
export const getOrganisationAnalyticsTeamActivity = async ({
  userId,
  organisationId,
  range,
  from,
  to,
  timezone,
}: GetOrganisationAnalyticsTeamActivityOptions): Promise<TGetOrganisationAnalyticsTeamActivityResponse> => {
  const scope = await getOrganisationAnalyticsScope({ organisationId, userId });
  const resolvedRange = resolveTeamAnalyticsRange({ range, from, to, timezone });

  const { start, end } = resolvedRange;

  const teams = await getOrganisationAnalyticsTeams(scope.organisationId);

  if (teams.length === 0) {
    return {
      range: resolvedRange,
      teams: [],
    };
  }

  const { scopedEnvelopes, firstSent } = buildFirstSentCtes({
    envelopeScope: scope.envelopeScope,
    sentFrom: start,
    sentTo: end,
  });

  const rows = await db
    .with(scopedEnvelopes, firstSent)
    .select({
      teamId: scopedEnvelopes.teamId,
      sent: sql<string>`count(*)`,
      completed: countWhere(eq(scopedEnvelopes.status, DocumentStatus.COMPLETED)),
      pending: countWhere(eq(scopedEnvelopes.status, DocumentStatus.PENDING)),
      lastActiveAt: sql<Date | null>`max(${firstSent.sentAt})`.mapWith(documentAuditLogs.createdAt),
    })
    .from(firstSent)
    .innerJoin(scopedEnvelopes, eq(scopedEnvelopes.id, firstSent.envelopeId))
    .groupBy(scopedEnvelopes.teamId);

  const activityByTeamId = new Map(rows.map((row) => [row.teamId, row]));

  const teamActivity = teams.map((team) => {
    const activity = activityByTeamId.get(team.id);

    const sent = activity ? toTeamAnalyticsCount(activity.sent) : 0;
    const completed = activity ? toTeamAnalyticsCount(activity.completed) : 0;
    const pending = activity ? toTeamAnalyticsCount(activity.pending) : 0;

    return {
      id: team.id,
      name: team.name,
      url: team.url,
      avatarImageId: team.avatarImageId,
      sent,
      completed,
      pending,
      completionRate: calculateTeamAnalyticsCompletionRate({ completed, sent }),
      lastActiveAt: activity?.lastActiveAt ?? null,
    };
  });

  teamActivity.sort((a, b) => {
    if (a.sent !== b.sent) {
      return b.sent - a.sent;
    }

    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  });

  return {
    range: resolvedRange,
    teams: teamActivity,
  };
};
