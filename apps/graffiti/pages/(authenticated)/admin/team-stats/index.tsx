import { currentMonthlyPeriod } from "@graffiti/lib/universal/monthly-period";
import { Input } from "@graffiti/ui/primitives/input";
import { Notice } from "@graffiti/ui/primitives/notice";
import { RadioGroup, RadioGroupItem } from "@graffiti/ui/primitives/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { Box, Group, Text } from "@mantine/core";
import { useMemo, useState } from "react";

import { AppFatePage } from "~/client/fate/app-fate-page";
import { useSearchParams } from "~/client/use-search-params";
import { urlInteger, urlString, useUrlFilters } from "~/client/use-url-filters";
import { SettingsHeader } from "~/components/general/settings-header";
import { AdminTeamStatsTable } from "~/components/tables/admin-team-stats-table";
import type { TeamStatsDisplayMode } from "~/components/tables/admin-team-stats-table";

import type { Props } from "./index.server";

import classes from "~/components/pages/admin/admin-pages.module.css";

/**
 * The earliest UTC calendar month for which stats exist (the month the feature launched).
 * Months before this never have data, so there's no point offering them in the filter.
 */
const EARLIEST_PERIOD = { year: 2026, month: 5 };

/**
 * Generate every UTC calendar month from `EARLIEST_PERIOD` up to the current month as
 * `YYYY-MM` strings, newest first.
 */
const generatePeriodOptions = (): Array<string> => {
  const periods: Array<string> = [];
  const now = new Date();

  let year = now.getUTCFullYear();
  let month = now.getUTCMonth() + 1;

  while (
    year > EARLIEST_PERIOD.year ||
    (year === EARLIEST_PERIOD.year && month >= EARLIEST_PERIOD.month)
  ) {
    periods.push(`${year}-${String(month).padStart(2, "0")}`);

    month -= 1;

    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }

  return periods;
};

export default function TeamStats(page: Props) {
  return (
    <AppFatePage {...page} record="admin-team-stats">
      {() => <TeamStatsContent />}
    </AppFatePage>
  );
}

const TeamStatsContent = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const [{ query: searchQuery }, setSearchFilters] = useUrlFilters({
    query: urlString,
    page: urlInteger,
  });

  const [displayMode, setDisplayMode] = useState<TeamStatsDisplayMode>("usage");

  const periodOptions = useMemo(() => generatePeriodOptions(), []);

  const selectedPeriod = searchParams.get("period") ?? currentMonthlyPeriod();

  const onSearchQueryChange = (value: string) => {
    setSearchFilters(
      {
        query: value,
        page: null,
      },
      {
        history: "replace",
        debounceMs: 500,
      },
    );
  };

  const onPeriodChange = (value: string) => {
    const params = new URLSearchParams(window.location.search);

    params.set("period", value);
    params.delete("page");

    void setSearchParams(params);
  };

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Team Stats"
        subtitle="View, sort and filter monthly usage stats across teams"
      />

      <Box mt="md" className={classes.filterRow}>
        <Box className={classes.filterGrow}>
          <Input
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search by team name, URL or ID"
          />
        </Box>

        <Select value={selectedPeriod} onValueChange={onPeriodChange}>
          <SelectTrigger className={classes.filterSelect}>
            <SelectValue placeholder="Period" />
          </SelectTrigger>
          <SelectContent>
            {periodOptions.map((period) => (
              <SelectItem key={period} value={period}>
                {period}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Box>

      <Box mt="md">
        <AdminTeamStatsTable displayMode={displayMode} />
      </Box>

      <RadioGroup
        value={displayMode}
        onValueChange={(value) => setDisplayMode(value === "averages" ? "averages" : "usage")}
        className={classes.radioPanel}
      >
        <Group gap="xs" wrap="nowrap">
          <RadioGroupItem id="display-usage" value="usage" />
          <Text component="label" htmlFor="display-usage" c="dimmed" size="sm">
            Show usage
          </Text>
        </Group>

        <Group gap="xs" wrap="nowrap">
          <RadioGroupItem id="display-averages" value="averages" />
          <Text component="label" htmlFor="display-averages" c="dimmed" size="sm">
            Show daily averages for documents, emails and API usages
          </Text>
        </Group>
      </RadioGroup>

      <Notice tone="neutral" className={classes.statsNote}>
        Document and email counts record each time the action was attempted, so they can include
        ones that then failed.
      </Notice>
    </div>
  );
};
