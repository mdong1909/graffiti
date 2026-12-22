import { Button } from "@graffiti/ui/primitives/button";
import { Box } from "@mantine/core";
import { Link } from "@void/react";

import { SettingsHeader } from "~/components/general/settings-header";
import { TeamInsightsTable } from "~/components/tables/team-insights-table";

import type { Props } from "./[id].server";

export default function TeamInsights({
  insights,
  page,
  perPage,
  dateRange,
  view,
  teamName,
  teamId,
}: Props) {
  return (
    <div>
      <SettingsHeader
        hideDivider
        title={teamName}
        subtitle="Signing activity for this team's users and documents"
      >
        <Button variant="outline" asChild>
          <Link href={`/admin/teams/${teamId}`}>Manage team</Link>
        </Button>
      </SettingsHeader>

      <Box mt="md">
        <TeamInsightsTable
          insights={insights}
          page={page}
          perPage={perPage}
          dateRange={dateRange}
          view={view}
        />
      </Box>
    </div>
  );
}
