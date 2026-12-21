import { getOrganisationInsights } from '@graffiti/lib/server-only/admin/get-signing-volume';
import type { DateRange } from '@graffiti/lib/types/search-params';
import { DATE_RANGES } from '@graffiti/lib/types/search-params';
import { isOneOf } from '@graffiti/lib/utils/one-of';
import type { InferProps } from 'void';
import { defineHandler, defineHead } from 'void';

import type { OrganisationOverview } from '../../../../src/components/tables/admin-organisation-overview-table';
import { requireAdmin } from '../../../../src/server/require-admin';

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: 'Organisation Insights' }));

const isSortBy = (value: string): value is 'name' | 'createdAt' | 'signingVolume' =>
  value === 'name' || value === 'createdAt' || value === 'signingVolume';

const isSortOrder = (value: string): value is 'asc' | 'desc' => value === 'asc' || value === 'desc';

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  const query = new URL(c.req.url).searchParams;

  const rawSortBy = query.get('sortBy') || 'signingVolume';
  const rawSortOrder = query.get('sortOrder') || 'desc';

  const sortOrder: 'asc' | 'desc' = isSortOrder(rawSortOrder) ? rawSortOrder : 'desc';
  const sortBy: 'name' | 'createdAt' | 'signingVolume' = isSortBy(rawSortBy) ? rawSortBy : 'signingVolume';

  const page = Number(query.get('page')) || 1;
  const perPage = Number(query.get('perPage')) || 10;
  const search = query.get('search') || '';
  const dateRangeParam = query.get('dateRange');
  const dateRange: DateRange = isOneOf(DATE_RANGES, dateRangeParam) ? dateRangeParam : 'last30days';

  const { organisations, totalPages } = await getOrganisationInsights({
    search,
    page,
    perPage,
    sortBy,
    sortOrder,
    dateRange,
  });

  const typedOrganisations: Array<OrganisationOverview> = organisations.map((item) => ({
    id: String(item.id),
    name: item.name || '',
    signingVolume: item.signingVolume || 0,
    createdAt: item.createdAt || new Date(),
    teamCount: item.teamCount || 0,
    memberCount: item.memberCount || 0,
  }));

  return {
    organisations: typedOrganisations,
    totalPages,
    page,
    perPage,
    sortBy,
    sortOrder,
    dateRange,
  };
});
