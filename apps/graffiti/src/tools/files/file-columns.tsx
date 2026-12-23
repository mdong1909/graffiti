import { Badge } from "@graffiti/ui/Badge";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Text } from "@mantine/core";

import { FILE_STATUSES } from "./file-status";
import { formatDay } from "./format-day";
import type { FileRow } from "./views";

import classes from "./file-columns.module.css";

const NAME: TableColumn<FileRow> = {
  key: "name",
  label: "Name",
  isSortable: true,
  render: ({ name }) => (
    <Text size="sm" fw={500} truncate className={classes.name}>
      {name}
    </Text>
  ),
};

const NAME_AND_VENDOR: TableColumn<FileRow> = {
  ...NAME,
  render: ({ name, vendor, addedOn }) => (
    <div className={classes.name}>
      <Text size="sm" fw={500} truncate>
        {name}
      </Text>
      <Text size="xs" c="dimmed" truncate>
        {vendor ?? `Added ${formatDay(addedOn)}`}
      </Text>
    </div>
  ),
};

const STATUS: TableColumn<FileRow> = {
  key: "status",
  label: "Status",
  isSortable: true,
  minWidth: 104,
  render: ({ status }) =>
    status && (
      <Badge tone={FILE_STATUSES[status].tone} size="xs">
        {FILE_STATUSES[status].label}
      </Badge>
    ),
};

const VENDOR: TableColumn<FileRow> = {
  key: "vendor",
  label: "Vendor",
  isSortable: true,
  render: ({ status, vendor }) => vendor ?? (status && <NoValue>Not known</NoValue>),
};

const AREA: TableColumn<FileRow> = {
  key: "area",
  label: "Area of work",
  isSortable: true,
  render: ({ status, area }) => area ?? (status && <NoValue>Not known</NoValue>),
};

const ADDED: TableColumn<FileRow> = {
  key: "addedOn",
  label: "Added",
  isSortable: true,
  render: ({ addedOn }) => formatDay(addedOn),
};

const ENDS: TableColumn<FileRow> = {
  key: "endsOn",
  label: "Ends",
  isSortable: true,
  render: ({ status, startsOn, endsOn, areDatesConfirmed }) => {
    if (status === null) {
      return null;
    }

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

export const COLUMNS = [NAME, STATUS, VENDOR, AREA, ADDED, ENDS];
export const PHONE_COLUMNS = [NAME_AND_VENDOR, STATUS];

export const getSortBy =
  (key: string) =>
  (file: FileRow): string => {
    switch (key) {
      case "vendor":
        return file.vendor ?? "";
      case "area":
        return file.area ?? "";
      case "addedOn":
        return file.addedOn;
      // Nothing ends after a file with no end date.
      case "endsOn":
        return file.endsOn ?? "9999";
      case "status":
        return file.status ?? "";
      default:
        return file.name;
    }
  };
