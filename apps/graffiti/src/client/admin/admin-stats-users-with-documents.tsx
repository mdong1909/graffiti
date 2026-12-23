import type { GetUserWithDocumentMonthlyGrowth } from "~/server/admin/get-users-stats";

import { AdminMonthlyChart } from "./admin-monthly-chart";

export type AdminStatsUsersWithDocumentsChartProps = {
  title: string;
  data: GetUserWithDocumentMonthlyGrowth;
  completed?: boolean;
  tooltip: string;
};

export const AdminStatsUsersWithDocumentsChart = ({
  data,
  title,
  completed = false,
  tooltip,
}: AdminStatsUsersWithDocumentsChartProps) => (
  <AdminMonthlyChart
    title={title}
    label={tooltip}
    months={data.map(({ month, count, signed_count }) => ({
      month,
      value: Number(completed ? signed_count : count),
    }))}
  />
);
