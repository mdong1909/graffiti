import { Input } from '@graffiti/ui/primitives/input';

import { useSearchQueryInput } from '../../../../../../src/client/use-search-query-input';
import { TeamCreateDialog } from '../../../../../../src/components/dialogs/team-create-dialog';
import { SettingsHeader } from '../../../../../../src/components/general/settings-header';
import { OrganisationTeamsTable } from '../../../../../../src/components/tables/organisation-teams-table';

export default function OrganisationSettingsTeamsPage() {
  const [searchQuery, setSearchQuery] = useSearchQueryInput();

  return (
    <div>
      <SettingsHeader hideDivider title="Teams" subtitle="Manage the teams in this organisation.">
        <TeamCreateDialog />
      </SettingsHeader>

      <Input
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Search"
        className="mb-4"
      />

      <OrganisationTeamsTable />
    </div>
  );
}
