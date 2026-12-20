import { getOrganisationInsights } from '@documenso/lib/server-only/admin/get-signing-volume';
import type { DateRange } from '@documenso/lib/types/search-params';
import { Trans } from '@lingui/react/macro';

import { DateRangeFilter } from '~/components/filters/date-range-filter';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminOrganisationOverviewTable } from '~/components/tables/admin-organisation-overview-table';
import type { OrganisationOverview } from '~/components/tables/admin-organisation-overview-table';

import { DATE_RANGES } from '@documenso/lib/types/search-params';
import { isOneOf } from '@documenso/lib/utils/one-of';
import type { Route } from './+types/organisation-insights._index';

const isSortBy = (value: string): value is 'name' | 'createdAt' | 'signingVolume' =>
  value === 'name' || value === 'createdAt' || value === 'signingVolume';

const isSortOrder = (value: string): value is 'asc' | 'desc' => value === 'asc' || value === 'desc';

export async function loader({ request }: Route.LoaderArgs) {
  const url = new URL(request.url);

  const rawSortBy = url.searchParams.get('sortBy') || 'signingVolume';
  const rawSortOrder = url.searchParams.get('sortOrder') || 'desc';

  const sortOrder: 'asc' | 'desc' = isSortOrder(rawSortOrder) ? rawSortOrder : 'desc';
  const sortBy: 'name' | 'createdAt' | 'signingVolume' = isSortBy(rawSortBy) ? rawSortBy : 'signingVolume';

  const page = Number(url.searchParams.get('page')) || 1;
  const perPage = Number(url.searchParams.get('perPage')) || 10;
  const search = url.searchParams.get('search') || '';
  const dateRangeParam = url.searchParams.get('dateRange');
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
    customerId: item.customerId || '',
    subscriptionStatus: item.subscriptionStatus,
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
}

export default function Organisations({ loaderData }: Route.ComponentProps) {
  const { organisations, totalPages, page, perPage, sortBy, sortOrder, dateRange } = loaderData;

  return (
    <div>
      <SettingsHeader
        hideDivider
        title={<Trans>Organisation Insights</Trans>}
        subtitle={<Trans>Compare signing activity across organisations</Trans>}
      >
        <DateRangeFilter currentRange={dateRange} />
      </SettingsHeader>

      <div className="mt-4">
        <AdminOrganisationOverviewTable
          organisations={organisations}
          totalPages={totalPages}
          page={page}
          perPage={perPage}
          sortBy={sortBy}
          sortOrder={sortOrder}
          dateRange={dateRange}
        />
      </div>
    </div>
  );
}
