import { Button } from '@graffiti/ui/primitives/button';
import { Link } from '@void/react';

import { SettingsHeader } from '~/components/general/settings-header';
import { OrganisationInsightsTable } from '~/components/tables/organisation-insights-table';

import type { Props } from './[id].server';

export default function OrganisationInsights({
  insights,
  page,
  perPage,
  dateRange,
  view,
  organisationName,
  organisationId,
}: Props) {
  return (
    <div>
      <SettingsHeader
        hideDivider
        title={organisationName}
        subtitle="Signing activity for this organisation's teams, users and documents"
      >
        <Button variant="outline" asChild>
          <Link href={`/admin/organisations/${organisationId}`}>Manage organisation</Link>
        </Button>
      </SettingsHeader>

      <div className="mt-4">
        <OrganisationInsightsTable
          insights={insights}
          page={page}
          perPage={perPage}
          dateRange={dateRange}
          view={view}
        />
      </div>
    </div>
  );
}
