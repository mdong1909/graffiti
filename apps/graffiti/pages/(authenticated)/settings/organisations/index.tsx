import { OrganisationCreateDialog } from '../../../../src/components/dialogs/organisation-create-dialog';
import { OrganisationInvitations } from '../../../../src/components/general/organisations/organisation-invitations';
import { SettingsHeader } from '../../../../src/components/general/settings-header';
import { UserOrganisationsTable } from '../../../../src/components/tables/user-organisations-table';

export default function TeamsSettingsPage() {
  return (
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
  );
}
