import { FilterButtons } from "@graffiti/ui/FilterButtons";
import type { ListWindow } from "@graffiti/ui/TimeWindow";
import { Group } from "@mantine/core";
import { FunnelSimpleIcon, UserIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Entry, Variant } from "../Reference.tsx";

export function FilterButtonsEntry() {
  return (
    <Entry
      name="FilterButtons"
      from="@graffiti/ui/FilterButtons"
      purpose="Narrows a list with a named button for each filter, which says what’s picked, and its dates in view at the end. On a phone the dates come first, so the page’s own button can sit beside them, and the filters go on the row below."
      props={[
        ["filters", "label, icon, options, and what’s picked; isMultiple takes several"],
        ["dates", "the windows on offer and the one picked"],
      ]}
      insteadOf="a ListFilters, when there are two or three filters and no search"
      wide
    >
      <Variant label="One status, any number of senders">
        <Group gap="xs">
          <FilterButtonsDemo />
        </Group>
      </Variant>
    </Entry>
  );
}

function FilterButtonsDemo() {
  const [status, setStatus] = useState<ReadonlyArray<string>>(["pending"]);
  const [senders, setSenders] = useState<ReadonlyArray<string>>([]);
  const [window, setWindow] = useState<ListWindow>("any");

  return (
    <FilterButtons
      filters={[
        {
          label: "Status",
          icon: FunnelSimpleIcon,
          options: [
            { value: "draft", label: "Draft", count: 2 },
            { value: "pending", label: "Pending", count: 7 },
            { value: "completed", label: "Completed", count: "10,000+" },
          ],
          value: status,
          onChange: setStatus,
        },
        {
          label: "Sender",
          icon: UserIcon,
          options: [
            { value: "lee", label: "Lee Lorem" },
            { value: "namey", label: "Namey McFakerson" },
          ],
          value: senders,
          onChange: setSenders,
          isMultiple: true,
        },
      ]}
      dates={{
        presets: ["7d", "30d", "any"],
        value: window,
        onChange: setWindow,
      }}
    />
  );
}
