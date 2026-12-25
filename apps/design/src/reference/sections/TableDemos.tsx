import { parseAmount } from "@graffiti/shared/table/entry-lines.ts";
import type { EntryLine } from "@graffiti/shared/table/entry-lines.ts";
import type { TableSort } from "@graffiti/shared/table/rows.ts";
import { sortRows } from "@graffiti/shared/table/rows.ts";
import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { formatMoney } from "@graffiti/shared/utils/format-money.ts";
import { Badge } from "@graffiti/ui/Badge";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { DataTable } from "@graffiti/ui/tables/DataTable";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { EntryGrid } from "@graffiti/ui/tables/EntryGrid";
import { GroupedTable } from "@graffiti/ui/tables/GroupedTable";
import { RowDetails } from "@graffiti/ui/tables/RowDetails";
import { SelectionBar } from "@graffiti/ui/tables/SelectionBar";
import { TableBar } from "@graffiti/ui/tables/TableBar";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { useTablePages } from "@graffiti/ui/tables/useTablePages";
import { Button, SegmentedControl, Stack, Text, TextInput } from "@mantine/core";
import { DownloadSimpleIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";

import type { Contract } from "./tableData.ts";
import { CONTRACT_STATUSES, CONTRACTS, PRICE_LINES } from "./tableData.ts";

const NAME: TableColumn<Contract> = {
  key: "title",
  label: "Contract",
  isSortable: true,
  minWidth: 220,
  render: (contract) => (
    <>
      <Text size="sm" fw={500}>
        {contract.title}
      </Text>
      <Text size="xs" c="dimmed">
        {contract.vendor}
      </Text>
    </>
  ),
};

const SHORT_NAME: TableColumn<Contract> = {
  ...NAME,
  render: ({ title }) => (
    <Text size="sm" fw={500} maw={140} truncate>
      {title}
    </Text>
  ),
};

const STATUS: TableColumn<Contract> = {
  key: "status",
  label: "Status",
  width: 140,
  render: ({ status }) => (
    <Badge tone={CONTRACT_STATUSES[status].tone} size="xs">
      {CONTRACT_STATUSES[status].label}
    </Badge>
  ),
};

const ENDS: TableColumn<Contract> = {
  key: "endsOn",
  label: "Ends",
  isSortable: true,
  width: 130,
  render: (contract) => formatDate(contract.endsOn, { timeZone: "UTC" }),
};

const YEARLY: TableColumn<Contract> = {
  key: "yearly",
  label: "A year",
  isNumber: true,
  isSortable: true,
  width: 130,
  render: (contract) => formatMoney(contract.yearly),
};

export const RegisterDemo = () => {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<TableSort>({ key: "endsOn", isDescending: false });
  const [selectedIds, setSelectedIds] = useState<ReadonlyArray<string>>([]);

  const found = CONTRACTS.filter(({ title, vendor }) =>
    `${title} ${vendor}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const pages = useTablePages(found.length);
  const sorted = sortRows(found, getSortBy(sort.key), sort.isDescending);
  const selected = CONTRACTS.filter((contract) => selectedIds.includes(contract.id));

  return (
    <Stack gap="md">
      <TextInput
        w={320}
        maw="100%"
        aria-label="Search contracts"
        placeholder="Search contracts and vendors"
        leftSection={<MagnifyingGlassIcon size={16} />}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      <DataTable
        label="Contracts"
        columns={[NAME, STATUS, ENDS, YEARLY]}
        rows={sorted.slice((pages.page - 1) * pages.perPage, pages.page * pages.perPage)}
        getName={(contract) => contract.title}
        sort={sort}
        onSortChange={(next) => {
          setSort(next);
          pages.onPageChange(1);
        }}
        selectedIds={selectedIds}
        onSelectedChange={setSelectedIds}
        footer={
          <>
            {found.length === 0 && (
              <EmptyNote icon={MagnifyingGlassIcon}>No contract matches “{query}”</EmptyNote>
            )}
            <SelectionBar
              count={selected.length}
              note={`${formatMoney(getTotal(selected))} a year`}
              onClear={() => setSelectedIds([])}
            >
              <Button
                size="compact-sm"
                variant="default"
                leftSection={<DownloadSimpleIcon size={14} />}
              >
                Export
              </Button>
            </SelectionBar>
            <TablePages {...pages} />
          </>
        }
      />
    </Stack>
  );
};

export const GroupedDemo = () => {
  const [grouping, setGrouping] = useState<Grouping>("status");

  const nameOf = (contract: Contract) =>
    grouping === "status" ? CONTRACT_STATUSES[contract.status].label : contract.category;

  const groups = [...Map.groupBy(CONTRACTS, nameOf)].map(([name, rows]) => ({
    name,
    rows,
    total: formatMoney(getTotal(rows)),
  }));

  return (
    <Stack gap="md" align="stretch">
      <SegmentedControl<Grouping>
        size="xs"
        w="fit-content"
        aria-label="Group by"
        data={[
          { value: "status", label: "Status" },
          { value: "category", label: "Category" },
        ]}
        value={grouping}
        onChange={setGrouping}
      />
      <GroupedTable
        label="Contracts"
        columns={[NAME, ENDS, YEARLY]}
        groups={groups}
        footer={
          <TableBar>
            <Text size="sm" fw={600}>
              Total
            </Text>
            <Text size="sm" fw={600}>
              {formatMoney(getTotal(CONTRACTS))}
            </Text>
          </TableBar>
        }
      />
    </Stack>
  );
};

export const EntryGridDemo = () => {
  const [lines, setLines] = useState(PRICE_LINES);
  const [isSaving, setIsSaving] = useState(false);
  const saveTimer = useRef<number>(undefined);

  useEffect(() => () => window.clearTimeout(saveTimer.current), []);

  return (
    <EntryGrid
      label="Price schedule"
      columns={[
        { key: "item", label: "Item", placeholder: "Add an item" },
        { key: "quantity", label: "Quantity", placeholder: "0", isNumber: true },
        { key: "rate", label: "Rate", placeholder: "0", isNumber: true },
      ]}
      lines={lines}
      onChange={(next) => {
        setLines(next);
        setIsSaving(true);
        window.clearTimeout(saveTimer.current);
        saveTimer.current = window.setTimeout(() => setIsSaving(false), 900);
      }}
      result={{
        label: "Amount",
        render: (line) => {
          const amount = getAmount(line);

          return amount === null ? "–" : formatMoney(amount, true);
        },
      }}
      totals={
        <Text size="sm" fw={600}>
          Total{" "}
          {formatMoney(
            lines.reduce((total, line) => total + (getAmount(line) ?? 0), 0),
            true,
          )}
        </Text>
      }
      saveState={isSaving ? "saving" : "saved"}
    />
  );
};

export const RowDetailsDemo = () => {
  const [openId, setOpenId] = useState<string | null>(null);

  const rows = CONTRACTS.slice(0, 8);
  const index = rows.findIndex((row) => row.id === openId);
  const contract = rows[index];
  const previous = rows[index - 1];
  const next = rows[index + 1];

  return (
    <Stack gap="md">
      <DataTable
        label="Contracts"
        columns={[SHORT_NAME, STATUS, ENDS, YEARLY]}
        rows={rows}
        openId={openId}
        onOpen={setOpenId}
      />
      <RowDetails
        isOpen={contract !== undefined}
        title={contract?.title ?? ""}
        description={contract?.vendor}
        facts={
          contract
            ? [
                [
                  { label: "Ends", value: formatDate(contract.endsOn, { timeZone: "UTC" }) },
                  { label: "A year", value: formatMoney(contract.yearly) },
                ],
                [
                  { label: "Category", value: contract.category },
                  { label: "Status", value: CONTRACT_STATUSES[contract.status].label },
                ],
              ]
            : []
        }
        action={
          <Button variant="default" fullWidth>
            Open contract
          </Button>
        }
        onPrevious={previous && (() => setOpenId(previous.id))}
        onNext={next && (() => setOpenId(next.id))}
        onClose={() => setOpenId(null)}
      />
    </Stack>
  );
};

type Grouping = "status" | "category";

const getSortBy = (key: string): ((contract: Contract) => string | number | Date) => {
  switch (key) {
    case "title":
      return (contract) => contract.title;
    case "yearly":
      return (contract) => contract.yearly;
    default:
      return (contract) => contract.endsOn;
  }
};

const getTotal = (contracts: ReadonlyArray<Contract>) =>
  contracts.reduce((total, contract) => total + contract.yearly, 0);

const getAmount = ({ cells }: EntryLine) => {
  const quantity = parseAmount(cells.quantity);
  const rate = parseAmount(cells.rate);

  return quantity === null || rate === null ? null : quantity * rate;
};
