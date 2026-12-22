import { AdminDashboardUsersTable } from "~/client/admin/admin-dashboard-users-table";
import { AdminUserCreateDialog } from "~/client/admin/admin-user-create-dialog";
import { AppFatePage } from "~/client/fate/app-fate-page";
import { SettingsHeader } from "~/client/settings/settings-header";

import type { Props } from "./index.server";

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
