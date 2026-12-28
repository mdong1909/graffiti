import { Badge } from "@graffiti/ui/Badge";
import { FactGrid } from "@graffiti/ui/FactGrid";
import { NoValue } from "@graffiti/ui/tables/NoValue";
import { Anchor, Button, Group, Stack, Text } from "@mantine/core";
import { DownloadSimpleIcon, SparkleIcon, TagIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import type { EstateFile } from "./estate-files";
import { formatDay } from "./filed-contracts";

type FileDetailsProps = {
  file: EstateFile;
  tagEditor?: ReactNode;
  onEditCategories: () => void;
};

/** What's known about one file, with its PDF to keep. */
export const FileDetails = ({ file, tagEditor, onEditCategories }: FileDetailsProps) => (
  <Stack gap="lg">
    {file.description !== "" && (
      <Group gap={6} wrap="nowrap" align="flex-start">
        {file.hasAiDescription && (
          <Text component="span" size="sm" c="dimmed">
            <SparkleIcon size={16} role="img" aria-label="AI-generated description" />
          </Text>
        )}
        <Text size="sm">{file.description}</Text>
      </Group>
    )}
    <FactGrid groups={getFacts(file, tagEditor)} />

    <Group grow gap="sm">
      {file.opensOn === undefined && (
        <Button variant="default" leftSection={<DownloadSimpleIcon size={16} />}>
          Download
        </Button>
      )}
      <Button variant="default" leftSection={<TagIcon size={16} />} onClick={onEditCategories}>
        Edit tags
      </Button>
    </Group>
    {!file.photo && !file.opensOn && (
      <Stack gap={4}>
        <Button variant="subtle" size="compact-sm">
          Check filing again
        </Button>
        <Text size="xs" c="dimmed">
          Checks tags and insurance vendors. Keeps your edits.
        </Text>
      </Stack>
    )}
  </Stack>
);

const getFacts = (file: EstateFile, tagEditor: ReactNode) => [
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
      label: "Tags",
      value:
        tagEditor ??
        (file.categories.length + file.unsureCategories.length > 0 ? (
          <Group gap={6}>
            {file.categories.map((name) => (
              <Badge key={name}>{name}</Badge>
            ))}
            {file.unsureCategories.map((name) => (
              <Badge
                key={name}
                tone="warning"
                tip={`It may be ${name}, but the AI isn’t sure. Say which under Edit tags.`}
              >
                {`${name}?`}
              </Badge>
            ))}
          </Group>
        ) : (
          <NoValue>{file.areCategoriesChecked ? "None fit" : "None"}</NoValue>
        )),
    },
    file.opensOn === undefined
      ? {
          label: "Added",
          value: (
            <Group gap={6}>
              {`${formatDay(file.addedOn)} by ${file.addedBy}`}
              <Button size="compact-xs" variant="subtle" color="gray" aria-label="Edit date added">
                Edit
              </Button>
            </Group>
          ),
        }
      : { label: "Opens", value: formatDay(file.opensOn) },
    { label: "Signed", value: file.signedOn !== "" && formatDay(file.signedOn) },
  ],
];
