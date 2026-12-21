import { OrganisationGroupType, OrganisationMemberRole } from '@graffiti/db/enums';
import { trpc } from '@graffiti/trpc/react';
import { AnimateGenericFadeInOut } from '@graffiti/ui/components/animate/animate-generic-fade-in-out';
import { Input } from '@graffiti/ui/primitives/input';

import { TeamGroupCreateDialog } from '~/components/dialogs/team-group-create-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { TeamInheritMemberAlert } from '~/components/general/teams/team-inherit-member-alert';
import { TeamGroupsTable } from '~/components/tables/team-groups-table';
import { useCurrentTeam } from '~/providers/team';
import { useQueryInput } from '../../../../../../src/client/use-query-input';

export default function TeamsSettingsGroupsPage() {
  const team = useCurrentTeam();

  const [searchQuery, setSearchQuery] = useQueryInput('query');

  const everyoneGroupQuery = trpc.team.group.find.useQuery({
    teamId: team.id,
    types: [OrganisationGroupType.INTERNAL_ORGANISATION],
    organisationRoles: [OrganisationMemberRole.MEMBER],
    perPage: 1,
  });

  const memberAccessTeamGroup = everyoneGroupQuery.data?.data[0] || null;

  return (
    <div>
      <SettingsHeader hideDivider title="Team Groups" subtitle="Manage the groups assigned to this team.">
        <TeamGroupCreateDialog />
      </SettingsHeader>

      <Input
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Search"
        className="mb-4"
      />

      <TeamGroupsTable />

      <AnimateGenericFadeInOut key={everyoneGroupQuery.isFetched ? 'true' : 'false'}>
        {everyoneGroupQuery.isFetched && <TeamInheritMemberAlert memberAccessTeamGroup={memberAccessTeamGroup} />}
      </AnimateGenericFadeInOut>
    </div>
  );
}
