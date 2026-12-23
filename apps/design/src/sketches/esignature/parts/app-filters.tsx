import { FilterButtons } from "@graffiti/ui/FilterButtons";
import { FunnelSimpleIcon, UserIcon } from "@phosphor-icons/react";

import type { DocumentsFilter } from "./use-documents-filter";
import { PERIODS, SENDERS } from "./use-documents-filter";

/** Status, sender and dates, as the app has them. */
export const AppFilters = ({ filter }: { filter: DocumentsFilter }) => (
  <FilterButtons
    filters={[
      {
        label: "Status",
        icon: FunnelSimpleIcon,
        options: filter.statuses,
        value: filter.status === null ? [] : [filter.status],
        onChange: ([picked]) => filter.setStatus(picked ?? null),
      },
      {
        label: "Sender",
        icon: UserIcon,
        options: SENDERS.map((name) => ({ value: name, label: name })),
        value: filter.senders,
        onChange: filter.setSenders,
        isMultiple: true,
      },
    ]}
    dates={{
      presets: PERIODS,
      value: filter.period,
      onChange: filter.setPeriod,
    }}
  />
);
