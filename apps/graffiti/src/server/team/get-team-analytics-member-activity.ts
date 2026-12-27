import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import type {
  TGetTeamAnalyticsMemberActivityRequest,
  TGetTeamAnalyticsMemberActivityResponse,
} from "@graffiti/shared/types/team/get-team-analytics.types.ts";
import { resolveTeamAnalyticsRange } from "@graffiti/shared/utils/team-analytics-range.ts";
import { and, eq, inArray, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { documentAuditLogs, envelopes } from "../../../db/schema/index";
import {
  buildFirstSentCtes,
  calculateTeamAnalyticsCompletionRate,
  countWhere,
  getTeamAnalyticsMembers,
  getTeamAnalyticsScope,
  toTeamAnalyticsCount,
} from "./get-team-analytics-scope";

export type GetTeamAnalyticsMemberActivityOptions = TGetTeamAnalyticsMemberActivityRequest & {
  userId: number;
  userEmail: string;
};

/**
 * Per-member activity for every current team member, scoped to documents the
 * caller can see. Members with no visible activity are included with zeros.
 *
 * A document counts as "sent" by a member when the member owns the envelope and
 * it has a DOCUMENT_SENT audit log inside the window. The app logs DOCUMENT_SENT
 * once per document, so the earliest log within the window is used as its sent
 * time (and drives "last active").
 */
export const getTeamAnalyticsMemberActivity = async ({
  userId,
  userEmail,
  estateId,
  range,
  from,
  to,
  timezone,
}: GetTeamAnalyticsMemberActivityOptions): Promise<TGetTeamAnalyticsMemberActivityResponse> => {
  const scope = await getTeamAnalyticsScope({ estateId, userId, userEmail });
  const resolvedRange = resolveTeamAnalyticsRange({ range, from, to, timezone });

  const { start, end } = resolvedRange;

  const members = await getTeamAnalyticsMembers(scope.estateId);

  if (members.length === 0) {
    return {
      range: resolvedRange,
      members: [],
    };
  }

  const memberUserIds = members.map((member) => member.id);

  const { scopedEnvelopes, firstSent } = buildFirstSentCtes({
    envelopeScope: and(scope.envelopeScope, inArray(envelopes.userId, memberUserIds)),
    sentFrom: start,
    sentTo: end,
  });

  const rows = await db
    .with(scopedEnvelopes, firstSent)
    .select({
      userId: scopedEnvelopes.userId,
      sent: sql<string>`count(*)`,
      completed: countWhere(eq(scopedEnvelopes.status, DocumentStatus.COMPLETED)),
      pending: countWhere(eq(scopedEnvelopes.status, DocumentStatus.PENDING)),
      lastActiveAt: sql<Date | null>`max(${firstSent.sentAt})`.mapWith(documentAuditLogs.createdAt),
    })
    .from(firstSent)
    .innerJoin(scopedEnvelopes, eq(scopedEnvelopes.id, firstSent.envelopeId))
    .groupBy(scopedEnvelopes.userId);

  const activityByUserId = new Map(rows.map((row) => [row.userId, row]));

  const memberActivity = members.map((member) => {
    const activity = activityByUserId.get(member.id);

    const sent = activity ? toTeamAnalyticsCount(activity.sent) : 0;
    const completed = activity ? toTeamAnalyticsCount(activity.completed) : 0;
    const pending = activity ? toTeamAnalyticsCount(activity.pending) : 0;

    return {
      userId: member.id,
      name: member.name,
      email: member.email,
      avatarImageId: member.avatarImageId,
      sent,
      completed,
      pending,
      completionRate: calculateTeamAnalyticsCompletionRate({ completed, sent }),
      lastActiveAt: activity?.lastActiveAt ?? null,
    };
  });

  memberActivity.sort((a, b) => {
    if (a.sent !== b.sent) {
      return b.sent - a.sent;
    }

    return (a.name || a.email).localeCompare(b.name || b.email, undefined, { sensitivity: "base" });
  });

  return {
    range: resolvedRange,
    members: memberActivity,
  };
};
