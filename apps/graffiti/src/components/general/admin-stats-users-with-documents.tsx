import type { GetUserWithDocumentMonthlyGrowth } from '@graffiti/lib/server-only/admin/get-users-stats';
import { Stack, Text, Title } from '@mantine/core';
import { DateTime } from 'luxon';
import type { TooltipProps } from 'recharts';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { NameType, ValueType } from 'recharts/types/component/DefaultTooltipContent';

import classes from './admin-chart.module.css';

export type AdminStatsUsersWithDocumentsChartProps = {
  className?: string;
  title: string;
  data: GetUserWithDocumentMonthlyGrowth;
  completed?: boolean;
  tooltip?: string;
};

const CustomTooltip = ({
  active,
  payload,
  label,
  tooltip,
}: TooltipProps<ValueType, NameType> & { tooltip?: string }) => {
  if (active && payload && payload.length) {
    return (
      <Stack gap={4} className={classes.tooltip}>
        <p>{label}</p>
        <Text c="accent">
          {`${tooltip} : `}
          <Text component="span" inherit c="bright">
            {payload[0].value}
          </Text>
        </Text>
      </Stack>
    );
  }

  return null;
};

const formattedData = (data: GetUserWithDocumentMonthlyGrowth, completed: boolean) => {
  return [...data].reverse().map(({ month, count, signed_count }) => {
    const formattedMonth = DateTime.fromFormat(month, 'yyyy-MM').toFormat('LLL');
    if (completed) {
      return {
        month: formattedMonth,
        count: Number(signed_count),
      };
    } else {
      return {
        month: formattedMonth,
        count: Number(count),
      };
    }
  });
};

export const AdminStatsUsersWithDocumentsChart = ({
  className,
  data,
  title,
  completed = false,
  tooltip,
}: AdminStatsUsersWithDocumentsChartProps) => {
  return (
    <div className={className}>
      <div className={classes.chart}>
        <div className={classes.header}>
          <Title order={3} size="h4">
            {title}
          </Title>
        </div>

        <ResponsiveContainer width="100%" height={400}>
          <BarChart data={formattedData(data, completed)}>
            <XAxis dataKey="month" />
            <YAxis />

            <Tooltip
              content={<CustomTooltip tooltip={tooltip} />}
              labelStyle={{
                color: 'var(--mantine-color-text)',
              }}
              cursor={{ fill: 'var(--mantine-primary-color-light)' }}
            />

            <Bar
              dataKey="count"
              fill="var(--mantine-primary-color-filled)"
              radius={[4, 4, 0, 0]}
              maxBarSize={60}
              label={tooltip}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
