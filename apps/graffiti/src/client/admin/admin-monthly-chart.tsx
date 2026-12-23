import { Bars } from "@graffiti/charts/bars/Bars.tsx";
import { DateTime } from "luxon";

type AdminMonthlyChartProps = {
  title: string;
  /** What each bar counts, for its tooltip. */
  label: string;
  /** Newest first, as the stats queries return them, with `month` as `yyyy-MM`. */
  months: Array<{ month: string; value: number }>;
};

/** A count for each month as bars, oldest first. */
export const AdminMonthlyChart = ({ title, label, months }: AdminMonthlyChartProps) => {
  const oldestFirst = [...months].reverse();

  return (
    <Bars
      card={{ title }}
      categories={oldestFirst.map(({ month }) =>
        DateTime.fromFormat(month, "yyyy-MM").toFormat("MMM yyyy"),
      )}
      series={[
        {
          id: "count",
          label,
          color: { color: "blue" },
          values: oldestFirst.map(({ value }) => value),
        },
      ]}
      format={formatCount}
    />
  );
};

const formatCount = (value: number) => value.toLocaleString("en-US");
