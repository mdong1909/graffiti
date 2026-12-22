import { currentMonthlyPeriod } from "@graffiti/lib/universal/monthly-period";
import {
  getQuotaUsagePercent,
  isQuotaExceeded,
  isQuotaNearing,
  normalizeCapacityLimit,
} from "@graffiti/lib/universal/quota-usage";
import { cn } from "@graffiti/ui/lib/utils";
import type { BadgeProps } from "@graffiti/ui/primitives/badge";
import { Badge } from "@graffiti/ui/primitives/badge";
import { Progress } from "@graffiti/ui/primitives/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { Group, Stack, Text, Title } from "@mantine/core";

import type { TeamClaim, TeamMonthlyStat } from "@graffiti/db/types";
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

type CapacityUsage = {
  members: number;
};

type UsageRow = {
  counter: "document" | "email" | "api";
  label: ReactNode;
  icon: Icon;
  used: number;
  effectiveLimit: number | null;
};

type TeamUsagePanelProps = {
  teamId: number;
  monthlyStats: Array<
    Pick<TeamMonthlyStat, "period" | "documentCount" | "emailCount" | "apiCount" | "emailReports">
  >;
  teamClaim: Omit<TeamClaim, "createdAt" | "updatedAt">;
  capacityUsage?: CapacityUsage;
};

type UsageCardState = {
  status: {
    label: ReactNode;
    variant: NonNullable<BadgeProps["variant"]>;
  };
  percent: number;
  hasFiniteLimit: boolean;
  progressClassName?: string;
  subtext: ReactNode;
};

type UsageCardStateOptions = {
  used: number;
  limit: number | null | undefined;
  footnote?: ReactNode;
};

const getUsageCardState = ({ used, limit, footnote }: UsageCardStateOptions): UsageCardState => {
  const percent = getQuotaUsagePercent(used, limit ?? null);
  const hasFiniteLimit = Boolean(limit && limit > 0);

  if (limit === null || limit === undefined) {
    return {
      status: { label: <>Unlimited</>, variant: "neutral" },
      percent,
      hasFiniteLimit,
      progressClassName: undefined,
      subtext: footnote ?? null,
    };
  }

  if (limit === 0) {
    return {
      status: { label: <>Blocked</>, variant: "destructive" },
      percent,
      hasFiniteLimit,
      progressClassName: undefined,
      subtext: footnote ?? <>Resource blocked</>,
    };
  }

  if (used > limit) {
    return {
      status: { label: <>Exceeded</>, variant: "destructive" },
      percent,
      hasFiniteLimit,
      progressClassName: classes.exceeded,
      subtext: footnote ?? null,
    };
  }

  if (isQuotaExceeded(limit, used)) {
    return {
      status: { label: <>Limit reached</>, variant: "orange" },
      percent,
      hasFiniteLimit,
      progressClassName: classes.limitReached,
      subtext: footnote ?? null,
    };
  }

  if (isQuotaNearing(limit, used)) {
    return {
      status: { label: <>Near limit</>, variant: "warning" },
      percent,
      hasFiniteLimit,
      progressClassName: classes.nearing,
      subtext: footnote ?? null,
    };
  }

  return {
    status: { label: <>Within limit</>, variant: "default" },
    percent,
    hasFiniteLimit,
    progressClassName: undefined,
    subtext: footnote ?? null,
  };
};

type UsageStatCardProps = {
  label: ReactNode;
  icon: Icon;
  used: number;
  limit: number | null | undefined;
  /** When true the card is a plain counter with no limit, status or progress. */
  countOnly?: boolean;
  footnote?: ReactNode;
  action?: ReactNode;
};

const UsageStatCard = ({
  label,
  icon: Icon,
  used,
  limit,
  countOnly = false,
  footnote,
  action,
}: UsageStatCardProps) => {
  const { status, percent, hasFiniteLimit, progressClassName, subtext } = getUsageCardState({
    used,
    limit,
    footnote,
  });

  return (
    <div className={classes.card}>
      <Group justify="space-between" gap="sm" wrap="nowrap">
        <Group gap="xs" wrap="nowrap" fz="sm" fw={500}>
          <Text component="span" c="dimmed" display="flex">
            <Icon size={16} />
          </Text>
          <span>{label}</span>
        </Group>

        {!countOnly && (
          <Badge variant={status.variant} size="small">
            {status.label}
          </Badge>
        )}
      </Group>

      <div className={classes.cardBody}>
        <Group justify="space-between" align="baseline" gap="xs">
          <Group align="baseline" gap={6}>
            <span className={cn(classes.count, classes.tabular)}>{used.toLocaleString()}</span>
            {hasFiniteLimit ? (
              <Text component="span" size="md" c="dimmed" className={classes.tabular}>
                / {limit?.toLocaleString()}
              </Text>
            ) : null}
          </Group>

          {hasFiniteLimit ? (
            <Text component="span" size="sm" fw={500} c="dimmed" className={classes.tabular}>
              {percent}%
            </Text>
          ) : null}
        </Group>

        {hasFiniteLimit ? (
          <Progress className={cn(classes.progress, progressClassName)} value={percent} />
        ) : null}

        {subtext ? (
          <Text mt="xs" size="xs" c="dimmed">
            {subtext}
          </Text>
        ) : null}
      </div>

      {action ? <div className={classes.action}>{action}</div> : null}
    </div>
  );
};

export const TeamUsagePanel = ({
  teamId,
  monthlyStats,
  teamClaim,
  capacityUsage,
}: TeamUsagePanelProps) => {
  const monthlyUsagePeriodId = useId();
  const [selectedPeriod, setSelectedPeriod] = useState<string | undefined>(
    () => monthlyStats[0]?.period,
  );

  const selectedStat =
    monthlyStats.find((stat) => stat.period === selectedPeriod) ?? monthlyStats[0];

  // Resetting a counter only affects the current month (the server hardcodes the
  // current period), so only offer the reset action when viewing the current month.
  const isCurrentPeriod = selectedStat?.period === currentMonthlyPeriod();

  const capacityRows = capacityUsage
    ? [
        {
          key: "members",
          label: <>Members</>,
          icon: UsersIcon,
          used: capacityUsage.members,
          limit: normalizeCapacityLimit(teamClaim.memberCount),
        },
      ]
    : [];

  const monthlyRows: Array<UsageRow> = [
    {
      counter: "document",
      label: <>Documents</>,
      icon: FileIcon,
      used: selectedStat?.documentCount ?? 0,
      effectiveLimit: teamClaim.documentQuota,
    },
    {
      counter: "email",
      label: <>Emails</>,
      icon: EnvelopeIcon,
      used: selectedStat?.emailCount ?? 0,
      effectiveLimit: teamClaim.emailQuota,
    },
    {
      counter: "api",
      label: <>API requests</>,
      icon: PlugIcon,
      used: selectedStat?.apiCount ?? 0,
      effectiveLimit: teamClaim.apiQuota,
    },
  ];

  return (
    <Stack gap="lg" className={classes.panel}>
      {capacityRows.length > 0 ? (
        <div className={classes.grid}>
          {capacityRows.map((row) => (
            <UsageStatCard
              key={row.key}
              label={row.label}
              icon={row.icon}
              used={row.used}
              limit={row.limit}
            />
          ))}
        </div>
      ) : null}

      <Stack gap="sm">
        <div className={classes.monthlyHeader}>
          <Title id={monthlyUsagePeriodId} order={3} size="h5">
            Monthly usage
          </Title>

          {monthlyStats.length > 0 ? (
            <Select value={selectedStat?.period} onValueChange={setSelectedPeriod}>
              <SelectTrigger
                className={classes.periodTrigger}
                aria-labelledby={monthlyUsagePeriodId}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {monthlyStats.map((stat) => (
                  <SelectItem key={stat.period} value={stat.period}>
                    {stat.period}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
        </div>

        <div className={classes.grid}>
          {monthlyRows.map((row) => (
            <UsageStatCard
              key={row.counter}
              label={row.label}
              icon={row.icon}
              used={row.used}
              limit={row.effectiveLimit}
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
            limit={null}
            countOnly
            footnote="Sent this period"
          />
        </div>
      </Stack>
    </Stack>
  );
};
