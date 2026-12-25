import { Stack } from "@mantine/core";

import { AdminTeamsTable } from "~/client/admin/admin-teams-table";
import { AppFatePage } from "~/client/fate/app-fate-page";
import { ListSearch } from "~/client/navigation/list-search";
import { SettingsHeader } from "~/client/settings/settings-header";

import type { Props } from "./index.server";

export default function Teams(page: Props) {
  return (
    <div>
      <SettingsHeader hideDivider title="Manage teams" subtitle="Every team and its owner" />

      <Stack gap="md" mt="md">
        <ListSearch />

        <AppFatePage {...page} record="admin-teams">
          {() => <AdminTeamsTable />}
        </AppFatePage>
      </Stack>
    </div>
  );
}
