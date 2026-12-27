import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import type {
  TGetTeamAnalyticsOverviewRequest,
  TGetTeamAnalyticsOverviewResponse,
} from "@graffiti/shared/types/team/get-team-analytics.types.ts";
import { resolveTeamAnalyticsRange } from "@graffiti/shared/utils/team-analytics-range.ts";
import { and, eq, gte, inArray, lt } from "drizzle-orm";

import { db } from "../../../db/client";
import {
  buildFirstSentCtes,
  calculateTeamAnalyticsCompletionRate,
  countDistinctWhere,
  countWhere,
  getTeamAnalyticsMembers,
  getTeamAnalyticsScope,
  toTeamAnalyticsCount,
} from "./get-team-analytics-scope";

export type GetTeamAnalyticsOverviewOptions = TGetTeamAnalyticsOverviewRequest & {
  userId: number;
  userEmail: string;
};

/**
 * Headline team analytics: documents sent, completion rate and member activity
 * for the requested window and the window immediately before it.
 *
 * A document counts as "sent" in a window when its first DOCUMENT_SENT audit log
 * falls inside that window.
 */
export const getTeamAnalyticsOverview = async ({
  userId,
  userEmail,
  estateId,
  range,
  from,
  to,
  timezone,
}: GetTeamAnalyticsOverviewOptions): Promise<TGetTeamAnalyticsOverviewResponse> => {
  const scope = await getTeamAnalyticsScope({ estateId, userId, userEmail });
  const resolvedRange = resolveTeamAnalyticsRange({ range, from, to, timezone });

  const { start, end, previousStart, previousEnd } = resolvedRange;

  const members = await getTeamAnalyticsMembers(scope.estateId);
  const memberUserIds = members.map((member) => member.id);

  const { scopedEnvelopes, firstSent } = buildFirstSentCtes({
    envelopeScope: scope.envelopeScope,
    sentFrom: previousStart,
    sentTo: end,
  });

  const inCurrentWindow = and(gte(firstSent.sentAt, start), lt(firstSent.sentAt, end));
  const inPreviousWindow = and(
    gte(firstSent.sentAt, previousStart),
    lt(firstSent.sentAt, previousEnd),
  );
  const isCompleted = eq(scopedEnvelopes.status, DocumentStatus.COMPLETED);

  // Only current members count as active, so senders who have since left the team
  // can never push "active" above "total".
  const activeMemberFilter =
    memberUserIds.length > 0
      ? and(inCurrentWindow, inArray(scopedEnvelopes.userId, memberUserIds))
      : inCurrentWindow;

  const [row] = await db
    .with(scopedEnvelopes, firstSent)
    .select({
      sentCurrent: countWhere(inCurrentWindow),
      sentPrevious: countWhere(inPreviousWindow),
      completedCurrent: countWhere(and(inCurrentWindow, isCompleted)),
      completedPrevious: countWhere(and(inPreviousWindow, isCompleted)),
      activeMembers: countDistinctWhere(scopedEnvelopes.userId, activeMemberFilter),
    })
    .from(firstSent)
    .innerJoin(scopedEnvelopes, eq(scopedEnvelopes.id, firstSent.envelopeId));

  if (!row) {
    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: "Analytics overview query returned no result",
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
      rate: calculateTeamAnalyticsCompletionRate({
        completed: completedCurrent,
        sent: sentCurrent,
      }),
      previousRate: calculateTeamAnalyticsCompletionRate({
        completed: completedPrevious,
        sent: sentPrevious,
      }),
    },
    members: {
      total: memberUserIds.length,
      active: memberUserIds.length === 0 ? 0 : toTeamAnalyticsCount(row.activeMembers),
    },
  };
};
