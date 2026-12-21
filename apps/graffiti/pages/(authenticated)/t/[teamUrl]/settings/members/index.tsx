import { Input } from '@graffiti/ui/primitives/input';

import { TeamMemberCreateDialog } from '~/components/dialogs/team-member-create-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { TeamMembersTable } from '~/components/tables/team-members-table';
import { useQueryInput } from '../../../../../../src/client/use-query-input';

export default function TeamsSettingsMembersPage() {
  const [searchQuery, setSearchQuery] = useQueryInput('query');

  return (
    <div>
      <SettingsHeader hideDivider title="Team Members" subtitle="Manage the members of your team.">
        <TeamMemberCreateDialog />
      </SettingsHeader>

      <Input
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Search"
        className="mb-4"
      />

      <TeamMembersTable />
    </div>
  );
}
