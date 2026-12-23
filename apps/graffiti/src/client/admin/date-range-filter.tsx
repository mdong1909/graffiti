import type { DateRange } from "@graffiti/shared/types/search-params.ts";
import { Group, Select } from "@mantine/core";
import { useTransition } from "react";

import { useUpdateSearchParams } from "../url/use-update-search-params";

import classes from "./date-range-filter.module.css";

type DateRangeFilterProps = {
  currentRange: DateRange;
};

export const DateRangeFilter = ({ currentRange }: DateRangeFilterProps) => {
  const [isPending, startTransition] = useTransition();
  const updateSearchParams = useUpdateSearchParams();

  const handleRangeChange = (value: DateRange) => {
    startTransition(() => {
      updateSearchParams({
        dateRange: value,
        page: 1,
      });
    });
  };

  return (
    <Group gap="xs">
      <Select
        allowDeselect={false}
        data={[
          { value: "last30days", label: "Last 30 Days" },
          { value: "last90days", label: "Last 90 Days" },
          { value: "lastYear", label: "Last Year" },
          { value: "allTime", label: "All Time" },
        ]}
        value={currentRange}
        onChange={(next) => {
          if (next !== null) {
            handleRangeChange(next);
          }
        }}
        disabled={isPending}
        className={classes.trigger}
      />
    </Group>
  );
};
