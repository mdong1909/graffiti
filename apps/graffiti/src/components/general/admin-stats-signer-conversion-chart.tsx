import type { GetSignerConversionMonthlyResult } from "@graffiti/lib/server-only/user/get-signer-conversion";
import { Title } from "@mantine/core";
import { DateTime } from "luxon";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import classes from "./admin-chart.module.css";

export type AdminStatsSignerConversionChartProps = {
  className?: string;
  title: string;
  cummulative?: boolean;
  data: GetSignerConversionMonthlyResult;
};

export const AdminStatsSignerConversionChart = ({
  className,
  data,
  title,
  cummulative = false,
}: AdminStatsSignerConversionChartProps) => {
  const formattedData = [...data].reverse().map(({ month, count, cume_count }) => {
    return {
      month: DateTime.fromFormat(month, "yyyy-MM").toFormat("MMM yyyy"),
      count: Number(count),
      signed_count: Number(cume_count),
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
              labelStyle={{
                color: "var(--mantine-color-text)",
              }}
              formatter={(value, name) => [
                Number(value).toLocaleString("en-US"),
                name === "Recipients",
              ]}
              cursor={{ fill: "var(--mantine-primary-color-light)" }}
            />

            <Bar
              dataKey={cummulative ? "signed_count" : "count"}
              fill="var(--mantine-primary-color-filled)"
              radius={[4, 4, 0, 0]}
              maxBarSize={60}
              label="Recipients"
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
