import { getOrganisationDetailedInsights } from '@documenso/lib/server-only/admin/get-organisation-detailed-insights';
import type { DateRange } from '@documenso/lib/types/search-params';
import { getAdminOrganisation } from '@documenso/trpc/server/admin-router/get-admin-organisation';
import { Button } from '@documenso/ui/primitives/button';
import { Trans } from '@lingui/react/macro';
import { Link } from 'react-router';

import { SettingsHeader } from '~/components/general/settings-header';
import { OrganisationInsightsTable } from '~/components/tables/organisation-insights-table';

import { DATE_RANGES } from '@documenso/lib/types/search-params';
import { isOneOf } from '@documenso/lib/utils/one-of';
import type { Route } from './+types/organisation-insights.$id';

export async function loader({ params, request }: Route.LoaderArgs) {
  const { id } = params;
  const url = new URL(request.url);

  const page = Number(url.searchParams.get('page')) || 1;
  const perPage = Number(url.searchParams.get('perPage')) || 10;
  const dateRangeParam = url.searchParams.get('dateRange');
  const dateRange: DateRange = isOneOf(DATE_RANGES, dateRangeParam) ? dateRangeParam : 'last30days';
  const viewParam = url.searchParams.get('view');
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
}

export default function OrganisationInsights({ loaderData }: Route.ComponentProps) {
  const { insights, page, perPage, dateRange, view, organisationName, organisationId } = loaderData;

  return (
    <div>
      <SettingsHeader
        hideDivider
        title={organisationName}
        subtitle={<Trans>Signing activity for this organisation's teams, users and documents</Trans>}
      >
        <Button variant="outline" asChild>
          <Link to={`/admin/organisations/${organisationId}`}>
            <Trans>Manage organisation</Trans>
          </Link>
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
