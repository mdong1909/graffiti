import { currentMonthlyPeriod } from '@graffiti/lib/universal/monthly-period';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Input } from '@graffiti/ui/primitives/input';
import { RadioGroup, RadioGroupItem } from '@graffiti/ui/primitives/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { Box, Group, Text } from '@mantine/core';
import { useMemo, useState } from 'react';
import { useListView, useView, useViews } from 'react-fate';
import { usePageRequest } from 'void-fate/react';

import {
  SubscriptionClaimListView,
  SubscriptionClaimsPageView,
  SubscriptionClaimView,
  allSubscriptionClaimsRequest,
} from '~/client/admin/teams-views';
import { AppFatePage } from '~/client/fate/app-fate-page';

import { useSearchParams } from '~/client/use-search-params';
import { urlInteger, urlString, useUrlFilters } from '~/client/use-url-filters';
import { SettingsHeader } from '~/components/general/settings-header';
import { AdminTeamStatsTable } from '~/components/tables/admin-team-stats-table';
import type { TeamStatsDisplayMode } from '~/components/tables/admin-team-stats-table';
import classes from '~/components/pages/admin/admin-pages.module.css';

import type { Props } from './index.server';

const ALL_CLAIMS_VALUE = 'all';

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

  while (year > EARLIEST_PERIOD.year || (year === EARLIEST_PERIOD.year && month >= EARLIEST_PERIOD.month)) {
    periods.push(`${year}-${String(month).padStart(2, '0')}`);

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

  const [displayMode, setDisplayMode] = useState<TeamStatsDisplayMode>('usage');

  const periodOptions = useMemo(() => generatePeriodOptions(), []);

  const selectedPeriod = searchParams.get('period') ?? currentMonthlyPeriod();
  const selectedClaim = searchParams.get('claimId') ?? ALL_CLAIMS_VALUE;

  const { subscriptionClaims: claimsPageRef } = usePageRequest(allSubscriptionClaimsRequest());
  const claimsPage = useView(SubscriptionClaimsPageView, claimsPageRef);
  const [claimItems = []] = useListView(SubscriptionClaimListView, claimsPage?.claims);
  const claimOptions = useViews(
    SubscriptionClaimView,
    claimItems.map(({ node }) => node),
  );

  const onSearchQueryChange = (value: string) => {
    setSearchFilters(
      {
        query: value,
        page: null,
      },
      {
        history: 'replace',
        debounceMs: 500,
      },
    );
  };

  const onPeriodChange = (value: string) => {
    const params = new URLSearchParams(window.location.search);

    params.set('period', value);
    params.delete('page');

    void setSearchParams(params);
  };

  const onClaimChange = (value: string) => {
    const params = new URLSearchParams(window.location.search);

    if (value === ALL_CLAIMS_VALUE) {
      params.delete('claimId');
    } else {
      params.set('claimId', value);
    }

    params.delete('page');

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

        <Select value={selectedClaim} onValueChange={onClaimChange}>
          <SelectTrigger className={classes.filterSelect}>
            <SelectValue placeholder="All claims" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_CLAIMS_VALUE}>All claims</SelectItem>
            {claimOptions.map((claim) => (
              <SelectItem key={claim.id} value={claim.id}>
                {claim.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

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
        onValueChange={(value) =>
          setDisplayMode(value === 'quotas' ? 'quotas' : value === 'averages' ? 'averages' : 'usage')
        }
        className={classes.radioPanel}
      >
        <Group gap="xs" wrap="nowrap">
          <RadioGroupItem id="display-usage" value="usage" />
          <Text component="label" htmlFor="display-usage" c="dimmed" size="sm">
            Show usage
          </Text>
        </Group>

        <Group gap="xs" wrap="nowrap">
          <RadioGroupItem id="display-quotas" value="quotas" />
          <Text component="label" htmlFor="display-quotas" c="dimmed" size="sm">
            Show usage with quotas
          </Text>
        </Group>

        <Group gap="xs" wrap="nowrap">
          <RadioGroupItem id="display-averages" value="averages" />
          <Text component="label" htmlFor="display-averages" c="dimmed" size="sm">
            Show daily averages for documents, emails and API usages
          </Text>
        </Group>
      </RadioGroup>

      <Alert variant="neutral" className={classes.statsNote}>
        <AlertDescription>
          Documents, emails and api values may not be accurate since they record the amount of times the action was
          attempted. Meaning these values may go over the actual quota, get rejected, and will still be recorded.
        </AlertDescription>
      </Alert>
    </div>
  );
};
