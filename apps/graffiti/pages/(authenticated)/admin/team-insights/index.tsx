import { Box } from "@mantine/core";

import { DateRangeFilter } from "~/components/filters/date-range-filter";
import { SettingsHeader } from "~/components/general/settings-header";
import { AdminTeamOverviewTable } from "~/components/tables/admin-team-overview-table";

import type { Props } from "./index.server";

export default function TeamInsights({
  teams,
  totalPages,
  page,
  perPage,
  sortBy,
  sortOrder,
  dateRange,
}: Props) {
  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Team Insights"
        subtitle="Compare signing activity across teams"
      >
        <DateRangeFilter currentRange={dateRange} />
      </SettingsHeader>

      <Box mt="md">
        <AdminTeamOverviewTable
          teams={teams}
          totalPages={totalPages}
          page={page}
          perPage={perPage}
          sortBy={sortBy}
          sortOrder={sortOrder}
          dateRange={dateRange}
        />
      </Box>
    </div>
  );
}
