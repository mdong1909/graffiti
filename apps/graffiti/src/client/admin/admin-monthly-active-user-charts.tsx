import type { GetMonthlyActiveUsersResult } from "~/server/admin/get-users-stats";

import { AdminMonthlyChart } from "./admin-monthly-chart";

export type MonthlyActiveUsersChartProps = {
  title: string;
  cummulative?: boolean;
  data: GetMonthlyActiveUsersResult;
};

export const MonthlyActiveUsersChart = ({
  data,
  title,
  cummulative = false,
}: MonthlyActiveUsersChartProps) => (
  <AdminMonthlyChart
    title={title}
    label={cummulative ? "Cumulative MAU" : "Monthly Active Users"}
    months={data.map(({ month, count, cume_count }) => ({
      month,
      value: Number(cummulative ? cume_count : count),
    }))}
  />
);
