import type { DateRange } from "@graffiti/shared/types/search-params.ts";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { Group } from "@mantine/core";
import { useTransition } from "react";

import { useUpdateSearchParams } from "../../../src/client/use-update-search-params";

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
      <Select value={currentRange} onValueChange={handleRangeChange} disabled={isPending}>
        <SelectTrigger className={classes.trigger}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="last30days">Last 30 Days</SelectItem>
          <SelectItem value="last90days">Last 90 Days</SelectItem>
          <SelectItem value="lastYear">Last Year</SelectItem>
          <SelectItem value="allTime">All Time</SelectItem>
        </SelectContent>
      </Select>
    </Group>
  );
};
