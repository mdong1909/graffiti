import type { TableSort } from "@graffiti/shared/table/rows.ts";
import { sortRows } from "@graffiti/shared/table/rows.ts";
import { findSameVendors } from "@graffiti/shared/vendors/vendor.ts";
import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { TilesPage } from "@graffiti/shell/layouts/TilesPage.tsx";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { AppLink } from "@graffiti/ui/AppLink";
import { Badge } from "@graffiti/ui/Badge";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Anchor, Group, Stack, Text } from "@mantine/core";
import { useState } from "react";

import { formatShortDay } from "../../estate/days";
import { TODAY } from "../files/parts/filed-contracts";
import type { SketchInfo } from "../sketch";
import { ESTATE_VENDORS, VENDOR_HREF } from "./parts/estate-vendors";
import { useCategoryFilter, VendorsBar } from "./parts/vendors-bar";

export const sketch: SketchInfo = {
  title: "A table to compare",
  summary:
    "A row for each vendor, the most recently active first, with what happened last, its work, what is still open, its contracts and its bids. Any heading sorts by it.",
  tradeOff: "On a phone the later columns are a swipe away. Contacts are on the vendor’s page.",
  status: "proposed",
  alternativesFor: "The list",
  order: 20,
};

export const Sketch = () => {
  const { shown, ...filter } = useCategoryFilter(ESTATE_VENDORS);
  const [sort, setSort] = useState<TableSort>({ key: "last", isDescending: true });
  const sortBy = SORTS[sort.key] ?? getLastDay;

  return (
    <TilesPage>
      <Stack gap="lg">
        <VendorsBar {...filter} />
        <DataTable
          label="Vendors"
          columns={COLUMNS}
          rows={sortRows(shown, sortBy, sort.isDescending)}
          sort={sort}
          onSortChange={setSort}
          isLinked
        />
      </Stack>
    </TilesPage>
  );
};

const getLastDay = ({ history }: Vendor) => history[0]?.day ?? "";

const countOpen = ({ history }: Vendor) => history.filter(({ isOpen }) => isOpen).length;

const countKind = ({ history }: Vendor, kind: "contract" | "tender") =>
  history.filter((entry) => entry.kind === kind).length;

const countBids = ({ history }: Vendor) =>
  history.filter(({ kind, status }) => kind === "tender" && status?.label === "Bid").length;

const SORTS: Record<string, (vendor: Vendor) => string | number> = {
  name: ({ name }) => name,
  open: countOpen,
  contracts: (vendor) => countKind(vendor, "contract"),
  last: getLastDay,
  work: ({ categories }) => categories.map(({ name }) => name).join(", "),
  bids: countBids,
};

const COLUMNS: ReadonlyArray<TableColumn<Vendor>> = [
  {
    key: "name",
    label: "Vendor",
    isSortable: true,
    minWidth: 200,
    render: (vendor) => (
      <Group gap={10} wrap="nowrap">
        <AccountAvatar name={vendor.name} size={24} />
        <Stack gap={2} align="flex-start">
          <Anchor component={AppLink} href={VENDOR_HREF} size="sm" c="inherit" fw={500}>
            {vendor.name}
          </Anchor>
          {findSameVendors(vendor, ESTATE_VENDORS).length > 0 && (
            <Badge tone="warning" size="xs">
              Listed twice?
            </Badge>
          )}
        </Stack>
      </Group>
    ),
  },
  {
    key: "last",
    label: "Latest",
    isSortable: true,
    minWidth: 220,
    render: ({ history: [latest] }) =>
      latest ? (
        <>
          <Text size="sm">{latest.title}</Text>
          <Text size="xs" c="dimmed">
            {formatShortDay(latest.day, TODAY)}
          </Text>
        </>
      ) : (
        <NoValue>Nothing yet</NoValue>
      ),
  },
  {
    key: "work",
    label: "Work",
    isSortable: true,
    minWidth: 130,
    render: ({ categories }) =>
      categories.length > 0 ? (
        <Text size="sm">{categories.map(({ name }) => name).join(", ")}</Text>
      ) : (
        <NoValue>Not said</NoValue>
      ),
  },
  {
    key: "open",
    label: "Open",
    isNumber: true,
    isSortable: true,
    render: (vendor) => countOpen(vendor) || <NoValue>0</NoValue>,
  },
  {
    key: "contracts",
    label: "Contracts",
    isNumber: true,
    isSortable: true,
    render: (vendor) => countKind(vendor, "contract") || <NoValue>0</NoValue>,
  },
  {
    key: "bids",
    label: "Bids sent",
    isNumber: true,
    isSortable: true,
    minWidth: 90,
    render: (vendor) => {
      const asked = countKind(vendor, "tender");

      return asked > 0 ? `${countBids(vendor)} of ${asked}` : <NoValue>Not asked</NoValue>;
    },
  },
];
