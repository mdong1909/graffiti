import { Badge } from "@graffiti/ui/Badge";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Button, Group, Stack, Text } from "@mantine/core";
import { DownloadSimpleIcon, TagIcon } from "@phosphor-icons/react";

import { getFileStatus } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { formatDay } from "./filed-contracts";

type FileDetailsProps = {
  file: EstateFile;
  onEditCategories: () => void;
  onEnd: () => void;
};

/** What's known about one file, with its PDF to keep. */
export const FileDetails = ({ file, onEditCategories, onEnd }: FileDetailsProps) => (
  <Stack gap="lg">
    {file.description !== "" && <Text size="sm">{file.description}</Text>}
    <FactGrid groups={getFacts(file)} />
    <Group grow gap="sm">
      {file.opensOn === undefined && (
        <Button variant="default" leftSection={<DownloadSimpleIcon size={16} />}>
          Download
        </Button>
      )}
      <Button variant="default" leftSection={<TagIcon size={16} />} onClick={onEditCategories}>
        Edit categories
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
    {
      label: "Categories",
      value:
        file.categories.length + file.unsureCategories.length > 0 ? (
          <Group gap={6}>
            {file.categories.map((name) => (
              <Badge key={name}>{name}</Badge>
            ))}
            {file.unsureCategories.map((name) => (
              <Badge
                key={name}
                tone="warning"
                tip={`It may be ${name}, but the AI isn’t sure. Say which under Edit categories.`}
              >
                {`${name}?`}
              </Badge>
            ))}
          </Group>
        ) : (
          <NoValue>{file.areCategoriesChecked ? "None fit" : "None"}</NoValue>
        ),
    },
    file.opensOn === undefined
      ? { label: "Added", value: `${formatDay(file.addedOn)} by ${file.addedBy}` }
      : { label: "Opens", value: formatDay(file.opensOn) },
    { label: "Signed", value: file.signedOn !== "" && formatDay(file.signedOn) },
    { label: "Ended by", value: file.endedBy },
  ],
];
