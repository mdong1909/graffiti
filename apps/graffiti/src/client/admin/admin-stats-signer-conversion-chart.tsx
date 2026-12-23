import type { GetSignerConversionMonthlyResult } from "~/server/user/get-signer-conversion";

import { AdminMonthlyChart } from "./admin-monthly-chart";

export type AdminStatsSignerConversionChartProps = {
  title: string;
  cummulative?: boolean;
  data: GetSignerConversionMonthlyResult;
};

export const AdminStatsSignerConversionChart = ({
  data,
  title,
  cummulative = false,
}: AdminStatsSignerConversionChartProps) => (
  <AdminMonthlyChart
    title={title}
    label="Recipients"
    months={data.map(({ month, count, cume_count }) => ({
      month,
      value: Number(cummulative ? cume_count : count),
    }))}
  />
);
