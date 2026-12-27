import { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import type {
  TGetTeamAnalyticsStatusBreakdownRequest,
  TGetTeamAnalyticsStatusBreakdownResponse,
} from "@graffiti/shared/types/team/get-team-analytics.types.ts";
import { resolveTeamAnalyticsRange } from "@graffiti/shared/utils/team-analytics-range.ts";
import { and, count, gte, lt } from "drizzle-orm";

import { db } from "../../../db/client";
import { envelopes } from "../../../db/schema/index";
import { getTeamAnalyticsScope } from "./get-team-analytics-scope";

export type GetTeamAnalyticsStatusBreakdownOptions = TGetTeamAnalyticsStatusBreakdownRequest & {
  userId: number;
  userEmail: string;
};

/**
 * Current status of every visible document created inside the requested window.
 */
export const getTeamAnalyticsStatusBreakdown = async ({
  userId,
  userEmail,
  estateId,
  range,
  from,
  to,
  timezone,
}: GetTeamAnalyticsStatusBreakdownOptions): Promise<TGetTeamAnalyticsStatusBreakdownResponse> => {
  const scope = await getTeamAnalyticsScope({ estateId, userId, userEmail });
  const resolvedRange = resolveTeamAnalyticsRange({ range, from, to, timezone });

  const { start, end } = resolvedRange;

  const groups = await db
    .select({
      status: envelopes.status,
      count: count(),
    })
    .from(envelopes)
    .where(and(scope.envelopeScope, gte(envelopes.createdAt, start), lt(envelopes.createdAt, end)))
    .groupBy(envelopes.status);

  const counts: Record<DocumentStatus, number> = {
    [DocumentStatus.DRAFT]: 0,
    [DocumentStatus.PENDING]: 0,
    [DocumentStatus.COMPLETED]: 0,
    [DocumentStatus.REJECTED]: 0,
    [DocumentStatus.CANCELLED]: 0,
  };

  for (const group of groups) {
    counts[group.status] = group.count;
  }

  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);

  return {
    range: resolvedRange,
    total,
    draft: counts[DocumentStatus.DRAFT],
    pending: counts[DocumentStatus.PENDING],
    completed: counts[DocumentStatus.COMPLETED],
    rejected: counts[DocumentStatus.REJECTED],
    cancelled: counts[DocumentStatus.CANCELLED],
  };
};
