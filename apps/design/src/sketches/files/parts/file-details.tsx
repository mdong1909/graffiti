import { FactGrid } from "@graffiti/ui/FactGrid";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Button, Group, Stack, Text } from "@mantine/core";
import { DownloadSimpleIcon } from "@phosphor-icons/react";

import { getFileStatus } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { formatDay } from "./filed-contracts";

type FileDetailsProps = {
  file: EstateFile;
  onEnd: () => void;
};

/** What's known about one file, with its PDF to keep. */
export const FileDetails = ({ file, onEnd }: FileDetailsProps) => (
  <Stack gap="lg">
    {file.description !== "" && <Text size="sm">{file.description}</Text>}
    <FactGrid groups={getFacts(file)} />
    <Group grow gap="sm">
      <Button variant="default" leftSection={<DownloadSimpleIcon size={16} />}>
        Download
      </Button>
      {getFileStatus(file)?.label === "Ongoing" && (
        <Button variant="default" onClick={onEnd}>
          Mark ended
        </Button>
      )}
    </Group>
  </Stack>
);

const getFacts = (file: EstateFile) => [
  [
    { label: "Vendor", value: file.vendor ?? <NoValue>Not known</NoValue> },
    { label: "Area", value: file.area || <NoValue>Not known</NoValue> },
    { label: "Added", value: `${formatDay(file.addedOn)} by ${file.addedBy}` },
    { label: "Signed", value: file.signedOn !== "" && formatDay(file.signedOn) },
    { label: "Ended by", value: file.endedBy },
  ],
];
