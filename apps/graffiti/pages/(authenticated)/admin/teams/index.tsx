import { Input } from "@graffiti/ui/primitives/input";
import { Stack } from "@mantine/core";

import { AdminTeamsTable } from "~/client/admin/admin-teams-table";
import { AppFatePage } from "~/client/fate/app-fate-page";
import { SettingsHeader } from "~/client/settings/settings-header";
import { urlInteger, urlString, useUrlFilters } from "~/client/url/use-url-filters";

import type { Props } from "./index.server";

export default function Teams(page: Props) {
  const [{ query: searchQuery }, setFilters] = useUrlFilters({
    query: urlString,
    page: urlInteger,
  });

  return (
    <div>
      <SettingsHeader hideDivider title="Manage teams" subtitle="Search and manage all teams" />

      <Stack gap="md" mt="md">
        <Input
          value={searchQuery}
          onChange={(e) =>
            setFilters(
              { query: e.target.value, page: null },
              { history: "replace", debounceMs: 500 },
            )
          }
          placeholder="Search by team ID, URL, name or owner email"
        />

        <AppFatePage {...page} record="admin-teams">
          {() => <AdminTeamsTable />}
        </AppFatePage>
      </Stack>
    </div>
  );
}
