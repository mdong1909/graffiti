import { Input } from '@graffiti/ui/primitives/input';
import { Tabs, TabsList, TabsTrigger } from '@graffiti/ui/primitives/tabs';
import { Link, useRouter } from '@void/react';
import { toHref } from '~/client/href';

import { useSearchParams } from '../../../../../../src/client/use-search-params';
import { useSearchQueryInput } from '../../../../../../src/client/use-search-query-input';
import { OrganisationMemberInviteDialog } from '../../../../../../src/components/dialogs/organisation-member-invite-dialog';
import { SettingsHeader } from '../../../../../../src/components/general/settings-header';
import { OrganisationMemberInvitesTable } from '../../../../../../src/components/tables/organisation-member-invites-table';
import { OrganisationMembersDataTable } from '../../../../../../src/components/tables/organisation-members-table';

export default function OrganisationSettingsMembersPage() {
  const [searchParams] = useSearchParams();
  const { path } = useRouter();

  const [searchQuery, setSearchQuery] = useSearchQueryInput();

  const currentTab = searchParams.get('tab') === 'invites' ? 'invites' : 'members';

  return (
    <div>
      <SettingsHeader hideDivider title="Organisation Members" subtitle="Manage the members or invite new members.">
        <OrganisationMemberInviteDialog />
      </SettingsHeader>

      <div>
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

        {currentTab === 'invites' ? (
          <OrganisationMemberInvitesTable key="invites" />
        ) : (
          <OrganisationMembersDataTable key="members" />
        )}
      </div>
    </div>
  );
}
