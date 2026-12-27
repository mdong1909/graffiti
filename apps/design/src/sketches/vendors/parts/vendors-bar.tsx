import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { FilterButtons } from "@graffiti/ui/FilterButtons";
import { Button, Group, VisuallyHidden } from "@mantine/core";
import { PlusIcon, TagIcon } from "@phosphor-icons/react";
import { useState } from "react";
import type { ComponentProps } from "react";

type Filter = ComponentProps<typeof FilterButtons>["filters"][number];

/** Narrows the vendors to the categories picked. */
export const useCategoryFilter = (vendors: ReadonlyArray<Vendor>) => {
  const [picked, setPicked] = useState<ReadonlyArray<string>>([]);
  const names = new Map(
    vendors.flatMap(({ categories }) => categories.map(({ id, name }) => [id, name] as const)),
  );

  const filter: Filter = {
    label: "Category",
    icon: TagIcon,
    options: [...names].map(([value, label]) => ({
      value,
      label,
      count: vendors.filter(({ categories }) => categories.some(({ id }) => id === value)).length,
    })),
    value: picked,
    onChange: setPicked,
    isMultiple: true,
  };

  return {
    filter,
    shown: vendors.filter(
      ({ categories }) => picked.length === 0 || categories.some(({ id }) => picked.includes(id)),
    ),
  };
};

/** The buttons over the list. There is no search here: the header's finds vendors. */
export const VendorsBar = ({ filter }: { filter?: Filter }) => (
  <Group gap="xs" justify={filter ? "space-between" : "flex-end"}>
    <VisuallyHidden component="h1">Vendors</VisuallyHidden>
    {filter && <FilterButtons filters={[filter]} />}
    <Button leftSection={<PlusIcon size={16} />}>Add</Button>
  </Group>
);
