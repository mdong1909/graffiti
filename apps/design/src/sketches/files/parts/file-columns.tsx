import { Badge } from "@graffiti/ui/Badge";
import type { TableColumn } from "@graffiti/ui/tables/DataTable";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Text } from "@mantine/core";

import { getFileStatus } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { formatDay } from "./filed-contracts";

import classes from "./file-columns.module.css";

const NAME: TableColumn<EstateFile> = {
  key: "name",
  label: "Name",
  isSortable: true,
  render: ({ name }) => (
    <Text size="sm" fw={500} truncate className={classes.name}>
      {name}
    </Text>
  ),
};

const NAME_AND_VENDOR: TableColumn<EstateFile> = {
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

const STATUS: TableColumn<EstateFile> = {
  key: "status",
  label: "Status",
  isSortable: true,
  minWidth: 132,
  render: (file) => {
    const status = getFileStatus(file);

    return (
      status && (
        <Badge tone={status.tone} size="xs">
          {status.label}
        </Badge>
      )
    );
  },
};

const VENDOR: TableColumn<EstateFile> = {
  key: "vendor",
  label: "Vendor",
  isSortable: true,
  render: ({ signedOn, vendor }) => vendor ?? (signedOn !== "" && <NoValue>Not known</NoValue>),
};

const AREA: TableColumn<EstateFile> = {
  key: "area",
  label: "Area of work",
  isSortable: true,
  render: ({ signedOn, area }) => area || (signedOn !== "" && <NoValue>Not known</NoValue>),
};

const ADDED: TableColumn<EstateFile> = {
  key: "addedOn",
  label: "Added",
  isSortable: true,
  render: ({ addedOn }) => formatDay(addedOn),
};

const ENDS: TableColumn<EstateFile> = {
  key: "endsOn",
  label: "Ends",
  isSortable: true,
  render: ({ signedOn, startsOn, endsOn, confirmedBy }) => {
    if (signedOn === "" && startsOn === "" && endsOn === "") {
      return null;
    }

    return (
      <>
        {endsOn === "" ? <NoValue>No end date</NoValue> : formatDay(endsOn)}
        {confirmedBy === null && (
          <Text size="xs" c="var(--mantine-color-yellow-text)">
            Not confirmed
          </Text>
        )}
      </>
    );
  },
};

export const FILE_COLUMNS = [NAME, STATUS, VENDOR, AREA, ADDED, ENDS];
export const PHONE_FILE_COLUMNS = [NAME_AND_VENDOR, STATUS];

export const getFileSortBy =
  (key: string) =>
  (file: EstateFile): string => {
    switch (key) {
      case "vendor":
        return file.vendor ?? "";
      case "area":
        return file.area;
      case "addedOn":
        return file.addedOn;
      // Nothing ends after a file with no end date.
      case "endsOn":
        return file.endsOn || "9999";
      case "status":
        return getFileStatus(file)?.label ?? "";
      default:
        return file.name;
    }
  };
