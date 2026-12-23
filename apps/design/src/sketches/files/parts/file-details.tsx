import { FactGrid } from "@graffiti/ui/FactGrid";
import { Notice } from "@graffiti/ui/Notice";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Button, Group, Stack, Text } from "@mantine/core";

import { getFileStatus } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { formatDay } from "./filed-contracts";

type FileDetailsProps = {
  file: EstateFile;
  onEdit: () => void;
  onEnd: () => void;
  onConfirm: () => void;
};

/** What's known about one file. Anything can be left empty until it's a contract. */
export const FileDetails = ({ file, onEdit, onEnd, onConfirm }: FileDetailsProps) => (
  <Stack gap="lg">
    {file.description !== "" && <Text size="sm">{file.description}</Text>}
    <FactGrid groups={getFacts(file)} />
    <Stack gap="sm">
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
      </Group>
    </Stack>
  </Stack>
);

export const hasUncheckedDates = ({ startsOn, endsOn, confirmedBy }: EstateFile) =>
  confirmedBy === null && (startsOn !== "" || endsOn !== "");

const getFacts = (file: EstateFile) => [
  [
    { label: "Vendor", value: file.vendor ?? <NoValue>None</NoValue> },
    { label: "Area", value: file.area || <NoValue>None</NoValue> },
    { label: "Starts", value: <Day day={file.startsOn} /> },
    { label: "Ends", value: <Day day={file.endsOn} /> },
  ],
  [
    { label: "Added", value: `${formatDay(file.addedOn)} by ${file.addedBy}` },
    { label: "Signed", value: file.signedOn !== "" && formatDay(file.signedOn) },
    { label: "Ended by", value: file.endedBy },
  ].filter(({ value }) => Boolean(value)),
];

const Day = ({ day }: { day: string }) =>
  day === "" ? <NoValue>No date</NoValue> : formatDay(day);
