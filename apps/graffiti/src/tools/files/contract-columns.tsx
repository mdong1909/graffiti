import { Badge } from "@graffiti/ui/Badge";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Text } from "@mantine/core";

import { CONTRACT_STATUSES } from "./contract-status";
import { formatDay } from "./format-day";
import type { FiledContract } from "./views";

import classes from "./contract-columns.module.css";

const NAME: TableColumn<FiledContract> = {
  key: "name",
  label: "Name",
  isSortable: true,
  render: ({ name }) => (
    <Text size="sm" fw={500} truncate className={classes.name}>
      {name}
    </Text>
  ),
};

const NAME_AND_VENDOR: TableColumn<FiledContract> = {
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

const STATUS: TableColumn<FiledContract> = {
  key: "status",
  label: "Status",
  isSortable: true,
  minWidth: 104,
  render: ({ status }) => (
    <Badge tone={CONTRACT_STATUSES[status].tone} size="xs">
      {CONTRACT_STATUSES[status].label}
    </Badge>
  ),
};

const VENDOR: TableColumn<FiledContract> = {
  key: "vendor",
  label: "Vendor",
  isSortable: true,
  render: ({ vendor }) => vendor ?? <NoValue>Not known</NoValue>,
};

const AREA: TableColumn<FiledContract> = {
  key: "area",
  label: "Area of work",
  isSortable: true,
  render: ({ area }) => area ?? <NoValue>Not known</NoValue>,
};

const SIGNED: TableColumn<FiledContract> = {
  key: "signedOn",
  label: "Signed",
  isSortable: true,
  render: ({ signedOn }) => formatDay(signedOn),
};

const ENDS: TableColumn<FiledContract> = {
  key: "endsOn",
  label: "Ends",
  isSortable: true,
  render: ({ startsOn, endsOn, areDatesConfirmed }) => {
    if (startsOn === null && endsOn === null && !areDatesConfirmed) {
      return <NoValue>Not known</NoValue>;
    }

    return (
      <>
        {endsOn === null ? <NoValue>No end date</NoValue> : formatDay(endsOn)}
        {!areDatesConfirmed && (
          <Text size="xs" c="var(--mantine-color-yellow-text)">
            Not confirmed
          </Text>
        )}
      </>
    );
  },
};

export const COLUMNS = [NAME, STATUS, VENDOR, AREA, SIGNED, ENDS];
export const PHONE_COLUMNS = [NAME_AND_VENDOR, STATUS];

export const getSortBy =
  (key: string) =>
  (contract: FiledContract): string => {
    switch (key) {
      case "vendor":
        return contract.vendor ?? "";
      case "area":
        return contract.area ?? "";
      case "signedOn":
        return contract.signedOn;
      // Nothing ends after a contract with no end date.
      case "endsOn":
        return contract.endsOn ?? "9999";
      case "status":
        return contract.status;
      default:
        return contract.name;
    }
  };
