import { useRefetch } from 'react-fate';

import { AppFatePage } from '../../../../src/client/fate/app-fate-page';
import { RefreshProvider } from '../../../../src/client/fate/refresh-context';
import { organisationsRequest } from '../../../../src/client/organisation/views';
import { OrganisationCreateDialog } from '../../../../src/components/dialogs/organisation-create-dialog';
import { OrganisationInvitations } from '../../../../src/components/general/organisations/organisation-invitations';
import { SettingsHeader } from '../../../../src/components/general/settings-header';
import { UserOrganisationsTable } from '../../../../src/components/tables/user-organisations-table';

import type { Props } from './index.server';

export default function TeamsSettingsPage({ userId, ...page }: Props) {
  return (
    <AppFatePage {...page} record={userId}>
      {() => <OrganisationsSettingsContent />}
    </AppFatePage>
  );
}

const OrganisationsSettingsContent = () => {
  const refetchOrganisations = useRefetch(organisationsRequest());

  return (
    <RefreshProvider refresh={refetchOrganisations}>
      <div>
        <SettingsHeader
          title="Organisations"
          subtitle="Manage all organisations you are currently associated with."
          hideDivider
        >
          <OrganisationCreateDialog />
        </SettingsHeader>

        <UserOrganisationsTable />

        <div className="mt-8 space-y-8">
          <OrganisationInvitations />
        </div>
      </div>
    </RefreshProvider>
  );
};
