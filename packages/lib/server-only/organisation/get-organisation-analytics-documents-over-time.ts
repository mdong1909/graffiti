import { db } from '@graffiti/db';
import { envelopes } from '@graffiti/db/schema';
import type {
  TGetOrganisationAnalyticsDocumentsOverTimeRequest,
  TGetOrganisationAnalyticsDocumentsOverTimeResponse,
} from '@graffiti/trpc/server/organisation-router/get-organisation-analytics.types';
import { and, gte, lt, sql } from 'drizzle-orm';
import { DateTime } from 'luxon';

import { resolveTeamAnalyticsRange } from '../../utils/team-analytics-range';
import { toTeamAnalyticsCount } from '../team/get-team-analytics-scope';
import { getOrganisationAnalyticsScope } from './get-organisation-analytics-scope';

export type GetOrganisationAnalyticsDocumentsOverTimeOptions = TGetOrganisationAnalyticsDocumentsOverTimeRequest & {
  userId: number;
};

/**
 * Number of documents created across the organisation per day (or per month for
 * `12m` and long custom ranges) inside the requested window, zero-filled so every
 * bucket is present. With month buckets the first and last points may cover only
 * part of a month.
 */
export const getOrganisationAnalyticsDocumentsOverTime = async ({
  userId,
  organisationId,
  range,
  from,
  to,
  timezone,
}: GetOrganisationAnalyticsDocumentsOverTimeOptions): Promise<TGetOrganisationAnalyticsDocumentsOverTimeResponse> => {
  const scope = await getOrganisationAnalyticsScope({ organisationId, userId });
  const resolvedRange = resolveTeamAnalyticsRange({ range, from, to, timezone });

  const { start, end, bucket } = resolvedRange;

  // `createdAt` is a naive TIMESTAMP holding UTC, so it must be tagged as UTC before
  // shifting into the request timezone; otherwise Postgres treats it as local time.
  const bucketDate = sql<string>`to_char(
    date_trunc(${bucket}, (${envelopes.createdAt} at time zone 'UTC') at time zone ${timezone}),
    'YYYY-MM-DD'
  )`;

  const rows = await db
    .select({
      date: bucketDate.as('date'),
      count: sql<string>`count(*)`,
    })
    .from(envelopes)
    .where(and(scope.envelopeScope, gte(envelopes.createdAt, start), lt(envelopes.createdAt, end)))
    .groupBy(sql`date`)
    .orderBy(sql`date`);

  const countsByDate = new Map(rows.map((row) => [row.date, toTeamAnalyticsCount(row.count)]));

  const points: TGetOrganisationAnalyticsDocumentsOverTimeResponse['points'] = [];

  const endTime = DateTime.fromJSDate(end, { zone: timezone });

  // Align the cursor to the bucket boundary so it produces the same keys as
  // `date_trunc` above. A custom range starting mid-month with month buckets would
  // otherwise miss its first (partial) month entirely.
  let cursor = DateTime.fromJSDate(start, { zone: timezone }).startOf(bucket);

  while (cursor < endTime) {
    const date = cursor.toFormat('yyyy-MM-dd');

    points.push({
      date,
      count: countsByDate.get(date) ?? 0,
    });

    cursor = cursor.plus(bucket === 'month' ? { months: 1 } : { days: 1 });
  }

  const total = points.reduce((sum, point) => sum + point.count, 0);

  return {
    range: resolvedRange,
    total,
    points,
  };
};
