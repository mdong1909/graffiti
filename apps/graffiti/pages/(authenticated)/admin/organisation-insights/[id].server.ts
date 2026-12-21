import { getOrganisationDetailedInsights } from '@graffiti/lib/server-only/admin/get-organisation-detailed-insights';
import type { DateRange } from '@graffiti/lib/types/search-params';
import { DATE_RANGES } from '@graffiti/lib/types/search-params';
import { isOneOf } from '@graffiti/lib/utils/one-of';
import { getAdminOrganisation } from '@graffiti/trpc/server/admin-router/get-admin-organisation';
import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

import { requireAdmin } from '../../../../src/server/require-admin';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Organisation Insights' }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  const id = c.req.param('id');

  if (!id) {
    return c.notFound();
  }

  const query = new URL(c.req.url).searchParams;

  const page = Number(query.get('page')) || 1;
  const perPage = Number(query.get('perPage')) || 10;
  const dateRangeParam = query.get('dateRange');
  const dateRange: DateRange = isOneOf(DATE_RANGES, dateRangeParam) ? dateRangeParam : 'last30days';
  const viewParam = query.get('view');
  const view = isOneOf(['teams', 'users', 'documents'], viewParam) ? viewParam : 'teams';

  const [insights, organisation] = await Promise.all([
    getOrganisationDetailedInsights({
      organisationId: id,
      page,
      perPage,
      dateRange,
      view,
    }),
    getAdminOrganisation({ organisationId: id }),
  ]);

  return {
    organisationId: id,
    organisationName: organisation.name,
    insights,
    page,
    perPage,
    dateRange,
    view,
  };
});
