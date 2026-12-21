import { AnimateGenericFadeInOut } from '@graffiti/ui/components/animate/animate-generic-fade-in-out';
import { Input } from '@graffiti/ui/primitives/input';
import { useListView, useView } from 'react-fate';
import type { FatePageMode } from 'void-fate/react';
import { usePageRequest } from 'void-fate/react';

import { AppFatePage } from '~/client/fate/app-fate-page';
import { useRefetchOnTeamDataChange } from '~/client/team/team-data-changed';
import { TeamGroupListView, TeamGroupsPageView, teamInheritGroupRequest } from '~/client/team/views';
import { TeamGroupCreateDialog } from '~/components/dialogs/team-group-create-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { TeamInheritMemberAlert } from '~/components/general/teams/team-inherit-member-alert';
import { TeamGroupsTable } from '~/components/tables/team-groups-table';
import { useQueryInput } from '../../../../../../src/client/use-query-input';

import type { Props } from './index.server';

export default function TeamsSettingsGroupsPage({ teamId, ...page }: Props) {
  return (
    <AppFatePage {...page} record={teamId}>
      {(mode) => <TeamsSettingsGroupsContent teamId={teamId} mode={mode} />}
    </AppFatePage>
  );
}

const TeamsSettingsGroupsContent = ({ teamId, mode }: { teamId: number; mode: FatePageMode }) => {
  const [searchQuery, setSearchQuery] = useQueryInput('query');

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

      <TeamGroupsTable mode={mode} />

      <TeamGroupsInheritMemberAlert teamId={teamId} mode={mode} />
    </div>
  );
};

const TeamGroupsInheritMemberAlert = ({ teamId, mode }: { teamId: number; mode: FatePageMode }) => {
  const request = teamInheritGroupRequest(teamId);

  const { teamGroups: pageRef } = usePageRequest(request, { mode });

  useRefetchOnTeamDataChange(request);

  const groupsPage = useView(TeamGroupsPageView, pageRef);
  const [items = []] = useListView(TeamGroupListView, groupsPage?.groups);
  const memberAccessTeamGroup = items[0] ? { id: String(items[0].node.id) } : null;

  return (
    <AnimateGenericFadeInOut>
      <TeamInheritMemberAlert memberAccessTeamGroup={memberAccessTeamGroup} />
    </AnimateGenericFadeInOut>
  );
};
