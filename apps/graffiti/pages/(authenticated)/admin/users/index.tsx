import { AppFatePage } from '~/client/fate/app-fate-page';

import { AdminUserCreateDialog } from '~/components/dialogs/admin-user-create-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminDashboardUsersTable } from '~/components/tables/admin-dashboard-users-table';

import type { Props } from './index.server';

export default function AdminManageUsersPage(page: Props) {
  return (
    <AppFatePage {...page} record="admin-users">
      {() => (
        <div>
          <SettingsHeader hideDivider title="Manage users" subtitle="Search and manage all users">
            <AdminUserCreateDialog />
          </SettingsHeader>

          <AdminDashboardUsersTable />
        </div>
      )}
    </AppFatePage>
  );
}
