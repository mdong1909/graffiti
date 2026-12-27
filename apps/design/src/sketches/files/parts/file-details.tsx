import { Badge } from "@graffiti/ui/Badge";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Anchor, Button, Group, Stack, Text } from "@mantine/core";
import { DownloadSimpleIcon, TagIcon } from "@phosphor-icons/react";

import type { EstateFile } from "./estate-files";
import { formatDay } from "./filed-contracts";

type FileDetailsProps = {
  file: EstateFile;
  onEditCategories: () => void;
};

/** What's known about one file, with its PDF to keep. */
export const FileDetails = ({ file, onEditCategories }: FileDetailsProps) => (
  <Stack gap="lg">
    {file.description !== "" && <Text size="sm">{file.description}</Text>}
    <FactGrid groups={getFacts(file)} />
    {file.filingNotes && (
      <Text size="sm" c="dimmed">
        AI review · {file.filingNotes}
      </Text>
    )}
    {file.example && <Text size="sm">Remembered for this estate · {file.example}</Text>}
    <Group grow gap="sm">
      {file.opensOn === undefined && (
        <Button variant="default" leftSection={<DownloadSimpleIcon size={16} />}>
          Download
        </Button>
      )}
      <Button variant="default" leftSection={<TagIcon size={16} />} onClick={onEditCategories}>
        Edit categories
      </Button>
    </Group>
    {!file.photo && !file.opensOn && (
      <Stack gap={4}>
        <Button variant="subtle" size="compact-sm">
          Check filing again
        </Button>
        <Text size="xs" c="dimmed">
          Checks categories and insurance vendors. Keeps your edits.
        </Text>
      </Stack>
    )}
  </Stack>
);

const getFacts = (file: EstateFile) => [
  [
    {
      label: "Vendor",
      value: (
        <Group gap={6}>
          {file.vendor ?? <NoValue>Not known</NoValue>}
          {file.opensOn === undefined && (
            <Button size="compact-xs" variant="subtle" color="gray" aria-label="Edit vendor">
              Edit
            </Button>
          )}
        </Group>
      ),
    },
    {
      label: "Broker",
      value: file.broker && (
        <Anchor component="span" inherit>
          {file.broker}
        </Anchor>
      ),
    },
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
  ],
];
