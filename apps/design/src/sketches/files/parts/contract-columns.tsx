import { Badge } from "@graffiti/ui/Badge";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Text } from "@mantine/core";

import { CONTRACT_STATUSES, formatDay, getContractStatus, TODAY } from "./filed-contracts";
import type { FiledContract } from "./filed-contracts";

import classes from "./contract-columns.module.css";

export const NAME: TableColumn<FiledContract> = {
  key: "name",
  label: "Name",
  isSortable: true,
  render: ({ name }) => (
    <Text size="sm" fw={500} truncate className={classes.name}>
      {name}
    </Text>
  ),
};

export const NAME_AND_VENDOR: TableColumn<FiledContract> = {
  ...NAME,
  render: ({ name, vendor }) => (
    <div className={classes.name}>
      <Text size="sm" fw={500} truncate>
        {name}
      </Text>
      <Text size="xs" c="dimmed" truncate>
        {vendor ?? "Vendor not known"}
      </Text>
    </div>
  ),
};

export const STATUS: TableColumn<FiledContract> = {
  key: "status",
  label: "Status",
  isSortable: true,
  minWidth: 104,
  render: (contract) => {
    const { label, tone } = CONTRACT_STATUSES[getContractStatus(contract, TODAY)];

    return (
      <Badge tone={tone} size="xs">
        {label}
      </Badge>
    );
  },
};

export const VENDOR: TableColumn<FiledContract> = {
  key: "vendor",
  label: "Vendor",
  isSortable: true,
  render: ({ vendor }) => vendor ?? <NoValue>Not known</NoValue>,
};

export const AREA: TableColumn<FiledContract> = {
  key: "area",
  label: "Area of work",
  isSortable: true,
  render: ({ area }) => area,
};

export const SIGNED: TableColumn<FiledContract> = {
  key: "signedOn",
  label: "Signed",
  isSortable: true,
  render: ({ signedOn }) => formatDay(signedOn),
};

export const ENDS: TableColumn<FiledContract> = {
  key: "endsOn",
  label: "Ends",
  isSortable: true,
  render: ({ endsOn, confirmedBy }) => (
    <>
      {endsOn === "" ? <NoValue>No end date</NoValue> : formatDay(endsOn)}
      {confirmedBy === null && (
        <Text size="xs" c="var(--mantine-color-yellow-text)">
          Not confirmed
        </Text>
      )}
    </>
  ),
};

export const getSortBy =
  (key: string) =>
  (contract: FiledContract): string => {
    switch (key) {
      case "vendor":
        return contract.vendor ?? "";
      case "area":
        return contract.area;
      case "signedOn":
        return contract.signedOn;
      // Nothing ends after a contract with no end date.
      case "endsOn":
        return contract.endsOn || "9999";
      case "status":
        return getContractStatus(contract, TODAY);
      default:
        return contract.name;
    }
  };
