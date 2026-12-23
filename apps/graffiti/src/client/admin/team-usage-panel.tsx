import type { TeamMonthlyStat } from "@db/types";
import { currentMonthlyPeriod } from "@graffiti/shared/monthly-period.ts";
import { Group, Stack, Text, Title, Select } from "@mantine/core";
import {
  EnvelopeIcon,
  EnvelopeOpenIcon,
  FileIcon,
  PlugIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { useId, useState } from "react";

import { TeamUsageResetButton } from "./team-usage-reset-button";

import classes from "./team-usage-panel.module.css";

type UsageRow = {
  counter: "document" | "email" | "api";
  label: ReactNode;
  icon: Icon;
  used: number;
};

type TeamUsagePanelProps = {
  teamId: number;
  monthlyStats: Array<
    Pick<TeamMonthlyStat, "period" | "documentCount" | "emailCount" | "apiCount" | "emailReports">
  >;
  memberCount: number;
};

type UsageStatCardProps = {
  label: ReactNode;
  icon: Icon;
  used: number;
  footnote?: ReactNode;
  action?: ReactNode;
};

const UsageStatCard = ({ label, icon: Icon, used, footnote, action }: UsageStatCardProps) => {
  return (
    <div className={classes.card}>
      <Group gap="xs" wrap="nowrap" fz="sm" fw={500}>
        <Text component="span" c="dimmed" display="flex">
          <Icon size={16} />
        </Text>
        <span>{label}</span>
      </Group>

      <div className={classes.cardBody}>
        <span className={classes.count}>{used.toLocaleString()}</span>

        {footnote ? (
          <Text mt="xs" size="xs" c="dimmed">
            {footnote}
          </Text>
        ) : null}
      </div>

      {action ? <div className={classes.action}>{action}</div> : null}
    </div>
  );
};

export const TeamUsagePanel = ({ teamId, monthlyStats, memberCount }: TeamUsagePanelProps) => {
  const monthlyUsagePeriodId = useId();
  const [selectedPeriod, setSelectedPeriod] = useState<string | undefined>(
    () => monthlyStats[0]?.period,
  );

  const selectedStat =
    monthlyStats.find((stat) => stat.period === selectedPeriod) ?? monthlyStats[0];

  // Resetting a counter only affects the current month (the server hardcodes the
  // current period), so only offer the reset action when viewing the current month.
  const isCurrentPeriod = selectedStat?.period === currentMonthlyPeriod();

  const monthlyRows: Array<UsageRow> = [
    {
      counter: "document",
      label: <>Documents</>,
      icon: FileIcon,
      used: selectedStat?.documentCount ?? 0,
    },
    {
      counter: "email",
      label: <>Emails</>,
      icon: EnvelopeIcon,
      used: selectedStat?.emailCount ?? 0,
    },
    {
      counter: "api",
      label: <>API requests</>,
      icon: PlugIcon,
      used: selectedStat?.apiCount ?? 0,
    },
  ];

  return (
    <Stack gap="lg" className={classes.panel}>
      <div className={classes.grid}>
        <UsageStatCard label="Members" icon={UsersIcon} used={memberCount} />
      </div>

      <Stack gap="sm">
        <div className={classes.monthlyHeader}>
          <Title id={monthlyUsagePeriodId} order={3} size="h5">
            Monthly usage
          </Title>

          {monthlyStats.length > 0 ? (
            <Select
              allowDeselect={false}
              data={monthlyStats.map((stat) => ({ value: stat.period, label: stat.period }))}
              value={selectedStat?.period}
              onChange={(next) => {
                if (next !== null) {
                  setSelectedPeriod(next);
                }
              }}
              className={classes.periodTrigger}
              aria-labelledby={monthlyUsagePeriodId}
            />
          ) : null}
        </div>

        <div className={classes.grid}>
          {monthlyRows.map((row) => (
            <UsageStatCard
              key={row.counter}
              label={row.label}
              icon={row.icon}
              used={row.used}
              action={
                selectedStat && isCurrentPeriod ? (
                  <TeamUsageResetButton teamId={teamId} counter={row.counter} />
                ) : undefined
              }
            />
          ))}

          <UsageStatCard
            label="Reports"
            icon={EnvelopeOpenIcon}
            used={selectedStat?.emailReports ?? 0}
            footnote="Sent this period"
          />
        </div>
      </Stack>
    </Stack>
  );
};
