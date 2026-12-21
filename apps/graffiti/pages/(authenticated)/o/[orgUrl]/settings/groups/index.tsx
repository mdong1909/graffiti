import { OrganisationGroupType } from '@graffiti/db/enums';
import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { useRefetch } from 'react-fate';
import { AppFatePage } from '~/client/fate/app-fate-page';
import { RefreshProvider } from '~/client/fate/refresh-context';
import { organisationGroupsRequest } from '~/client/organisation/views';
import { useSearchParams } from '~/client/use-search-params';
import { OrganisationGroupCreateDialog } from '~/components/dialogs/organisation-group-create-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { OrganisationGroupsDataTable } from '~/components/tables/organisation-groups-table';
import { parseOrganisationTableSearchParams } from '~/shared/organisation-table-search-params';

import type { Props } from './index.server';

export default function TeamsSettingsMembersPage({ orgUrl, ...page }: Props) {
  return (
    <AppFatePage {...page} record={orgUrl}>
      {() => <OrganisationGroupsContent />}
    </AppFatePage>
  );
}

const OrganisationGroupsContent = () => {
  const [searchParams] = useSearchParams();
  const organisation = useCurrentOrganisation();

  const refetchGroups = useRefetch(
    organisationGroupsRequest({
      organisationId: organisation.id,
      ...parseOrganisationTableSearchParams(searchParams),
      types: [OrganisationGroupType.CUSTOM],
    }),
  );

  return (
    <RefreshProvider refresh={refetchGroups}>
      <div>
        <SettingsHeader
          hideDivider
          title="Custom Organisation Groups"
          subtitle="Manage the custom groups of members for your organisation."
        >
          <OrganisationGroupCreateDialog />
        </SettingsHeader>

        <div>
          <OrganisationGroupsDataTable />
        </div>
      </div>
    </RefreshProvider>
  );
};
