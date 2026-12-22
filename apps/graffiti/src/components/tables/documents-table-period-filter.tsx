import { CalendarIcon } from "@phosphor-icons/react";

import { FilterPill } from "~/components/general/filter-pill";
import { DOCUMENTS_PERIOD_VALUES, useDocumentsSearchParams } from "~/utils/documents-search-params";

const PERIOD_OPTIONS = [
  { value: "7d", label: <>Last 7 days</> },
  { value: "14d", label: <>Last 14 days</> },
  { value: "30d", label: <>Last 30 days</> },
];

export const DocumentsTablePeriodFilter = () => {
  const [{ period }, setSearchParams] = useDocumentsSearchParams();

  const onChange = (newPeriod: string | null) => {
    void setSearchParams({
      period: DOCUMENTS_PERIOD_VALUES.find((value) => value === newPeriod) ?? null,
      page: null,
    });
  };

  return (
    <FilterPill
      icon={CalendarIcon}
      label="Period"
      value={period}
      onChange={onChange}
      options={PERIOD_OPTIONS}
      testId="documents-table-period-filter"
    />
  );
};
