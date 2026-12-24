import { Badge } from "@graffiti/ui/Badge";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { Notice } from "@graffiti/ui/Notice";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Button, Group, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";

import { getFileStatus } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { formatDay } from "./filed-contracts";
import { canDeleteFile } from "./trash";

type FileDetailsProps = {
  file: EstateFile;
  /** What to do about its signatures, above everything else to do with it. */
  action?: ReactNode;
  /** The way to its signing history, below. */
  history?: ReactNode;
  onEdit: () => void;
  onEnd: () => void;
  onDelete: () => void;
  onConfirm: () => void;
};

/** What's known about one file. Anything can be left empty until it's a contract. */
export const FileDetails = ({
  file,
  action,
  history,
  onEdit,
  onEnd,
  onDelete,
  onConfirm,
}: FileDetailsProps) => {
  const missing = getMissing(file);

  return (
    <Stack gap="lg">
      {file.description !== "" && <Text size="sm">{file.description}</Text>}
      <FactGrid groups={getFacts(file)} />
      <Stack gap="sm">
        {action}
        {missing.length > 0 && (
          <Notice tone="warning">Still missing: {WORDS.format(missing)}</Notice>
        )}
        {hasUncheckedDates(file) && (
          <Notice
            tone="info"
            action={
              <Button size="compact-sm" onClick={onConfirm}>
                Confirm
              </Button>
            }
          >
            Are these dates right?
          </Notice>
        )}
        <Group grow gap="sm">
          <Button variant="default" onClick={onEdit}>
            Edit
          </Button>
          {getFileStatus(file)?.label === "Ongoing" && (
            <Button variant="default" onClick={onEnd}>
              Mark ended
            </Button>
          )}
          {canDeleteFile(file) && (
            <Button variant="default" onClick={onDelete}>
              Delete
            </Button>
          )}
        </Group>
        {history}
      </Stack>
    </Stack>
  );
};

/** Something is still to fill in or to confirm. */
export const isUnchecked = (file: EstateFile) =>
  getMissing(file).length > 0 || hasUncheckedDates(file);

const hasUncheckedDates = ({ startsOn, endsOn, confirmedBy }: EstateFile) =>
  confirmedBy === null && (startsOn !== "" || endsOn !== "");

/** What nobody has filled in for a signed contract yet. */
const getMissing = ({ signedOn, vendor, area, startsOn, endsOn, confirmedBy }: EstateFile) =>
  signedOn === ""
    ? []
    : [
        vendor === null && "vendor",
        area === "" && "area of work",
        startsOn === "" && endsOn === "" && confirmedBy === null && "dates",
      ].filter((part) => part !== false);

const getFacts = (file: EstateFile) => [
  [
    { label: "Starts", value: <Day day={file.startsOn} /> },
    { label: "Ends", value: <Day day={file.endsOn} /> },
    {
      label: "Dates",
      value: hasUncheckedDates(file) ? (
        <Badge tone="warning" size="xs">
          Not confirmed
        </Badge>
      ) : (
        file.confirmedBy && `Confirmed by ${file.confirmedBy}`
      ),
    },
  ],
  [
    { label: "Vendor", value: file.vendor ?? <NoValue>Not known</NoValue> },
    { label: "Area", value: file.area || <NoValue>Not known</NoValue> },
    { label: "Added", value: `${formatDay(file.addedOn)} by ${file.addedBy}` },
    { label: "Signed", value: file.signedOn !== "" && formatDay(file.signedOn) },
    { label: "Ended by", value: file.endedBy },
  ],
];

const Day = ({ day }: { day: string }) =>
  day === "" ? <NoValue>No date</NoValue> : formatDay(day);

const WORDS = new Intl.ListFormat("en-US");
