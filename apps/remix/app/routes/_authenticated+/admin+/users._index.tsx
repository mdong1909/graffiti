import { AdminUserCreateDialog } from '~/components/dialogs/admin-user-create-dialog';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminDashboardUsersTable } from '~/components/tables/admin-dashboard-users-table';

export default function AdminManageUsersPage() {
  return (
    <div>
      <SettingsHeader hideDivider title="Manage users" subtitle="Search and manage all users">
        <AdminUserCreateDialog />
      </SettingsHeader>

      <AdminDashboardUsersTable />
    </div>
  );
}
