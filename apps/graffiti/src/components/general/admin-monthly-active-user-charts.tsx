import type { GetMonthlyActiveUsersResult } from "@graffiti/lib/server-only/admin/get-users-stats";
import { Stack, Text, Title } from "@mantine/core";
import { DateTime } from "luxon";
import type { TooltipProps } from "recharts";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";

import classes from "./admin-chart.module.css";

export type MonthlyActiveUsersChartProps = {
  className?: string;
  title: string;
  cummulative?: boolean;
  data: GetMonthlyActiveUsersResult;
};

const CustomTooltip = ({ active, payload, label }: TooltipProps<ValueType, NameType>) => {
  if (active && payload && payload.length) {
    return (
      <Stack gap={4} className={classes.tooltip}>
        <p>{label}</p>
        <Text c="accent">
          {payload[0].name === "cume_count" ? "Cumulative MAU" : "Monthly Active Users"}:{" "}
          <Text component="span" inherit c="bright">
            {Number(payload[0].value).toLocaleString("en-US")}
          </Text>
        </Text>
      </Stack>
    );
  }

  return null;
};

export const MonthlyActiveUsersChart = ({
  className,
  data,
  title,
  cummulative = false,
}: MonthlyActiveUsersChartProps) => {
  const formattedData = [...data].reverse().map(({ month, count, cume_count }) => {
    return {
      month: DateTime.fromFormat(month, "yyyy-MM").toFormat("MMM yyyy"),
      count: Number(count),
      cume_count: Number(cume_count),
    };
  });

  return (
    <div className={className}>
      <div className={classes.chart}>
        <div className={classes.header}>
          <Title order={3} size="h4">
            {title}
          </Title>
        </div>

        <ResponsiveContainer width="100%" height={400}>
          <BarChart data={formattedData}>
            <XAxis dataKey="month" />
            <YAxis />

            <Tooltip
              content={<CustomTooltip />}
              cursor={{ fill: "var(--mantine-primary-color-light)" }}
            />

            <Bar
              dataKey={cummulative ? "cume_count" : "count"}
              fill="var(--mantine-primary-color-filled)"
              radius={[4, 4, 0, 0]}
              maxBarSize={60}
              label={cummulative ? "Cumulative MAU" : "Monthly Active Users"}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
