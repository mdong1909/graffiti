import { DateRangeFilter } from '~/components/filters/date-range-filter';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminOrganisationOverviewTable } from '~/components/tables/admin-organisation-overview-table';

import type { Props } from './index.server';

export default function Organisations({
  organisations,
  totalPages,
  page,
  perPage,
  sortBy,
  sortOrder,
  dateRange,
}: Props) {
  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Organisation Insights"
        subtitle="Compare signing activity across organisations"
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
