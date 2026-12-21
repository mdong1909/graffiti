import { Input } from '@graffiti/ui/primitives/input';
import { Tabs, TabsList, TabsTrigger } from '@graffiti/ui/primitives/tabs';
import { Link, useRouter } from '@void/react';

import { toHref } from '~/client/href';
import { useSearchParams } from '~/client/use-search-params';
import { useSearchQueryInput } from '~/client/use-search-query-input';
import { TeamMemberInviteDialog } from '~/components/dialogs/team-member-invite-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { TeamMemberInvitesTable } from '~/components/tables/team-member-invites-table';
import { TeamMembersTable } from '~/components/tables/team-members-table';

export default function TeamsSettingsMembersPage() {
  const [searchParams] = useSearchParams();
  const { path } = useRouter();

  const [searchQuery, setSearchQuery] = useSearchQueryInput();

  const currentTab = searchParams.get('tab') === 'invites' ? 'invites' : 'members';

  return (
    <div>
      <SettingsHeader hideDivider title="Team Members" subtitle="Manage the members or invite new members.">
        <TeamMemberInviteDialog />
      </SettingsHeader>

      <div className="my-4 flex flex-row items-center justify-between space-x-4">
        <Input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search" />

        <Tabs value={currentTab} className="flex-shrink-0 overflow-x-auto">
          <TabsList>
            <TabsTrigger className="min-w-[60px]" value="members" asChild>
              <Link href={toHref(path)}>Active</Link>
            </TabsTrigger>

            <TabsTrigger className="min-w-[60px]" value="invites" asChild>
              <Link href={toHref(`${path}?tab=invites`)}>Pending</Link>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {currentTab === 'invites' ? <TeamMemberInvitesTable key="invites" /> : <TeamMembersTable key="members" />}
    </div>
  );
}
