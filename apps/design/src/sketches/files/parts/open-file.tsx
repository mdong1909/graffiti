import { Badge } from "@graffiti/ui/Badge";
import { Button, Group, Stack, Text, Title } from "@mantine/core";
import type { ReactNode } from "react";

import { getFileStatus, getMainAction } from "./estate-files";
import type { EstateFile } from "./estate-files";
import { FILE_ACTIONS, FileMenu } from "./file-actions";
import type { FileAction } from "./file-actions";
import { FileDetails } from "./file-details";
import { FileSigning } from "./file-signing";
import { formatDay } from "./filed-contracts";
import { ReadingPanel } from "./reading-panel";

type OpenFileProps = {
  file: EstateFile;
  isBehindDialog: boolean;
  /** Leave one out at the end of the tiles. */
  onPrevious?: () => void;
  onNext?: () => void;
  onAction: (action: FileAction) => void;
  onConfirm: () => void;
  onClose: () => void;
};

/** The app's panel for a file, with what signing needs in it too: the next thing to do, and who signs. */
export const OpenFile = ({
  file,
  isBehindDialog,
  onPrevious,
  onNext,
  onAction,
  onConfirm,
  onClose,
}: OpenFileProps) => {
  const status = getFileStatus(file);
  const main = getMainAction(file);

  return (
    <ReadingPanel
      file={file}
      isBehindDialog={isBehindDialog}
      actions={
        <>
          {status && (
            <Badge tone={status.tone} size="xs">
              {status.label}
            </Badge>
          )}
          {main && (
            <Button
              size="compact-sm"
              variant={main === "sign" || main === "continue" ? "filled" : "default"}
              onClick={() => onAction(main)}
            >
              {FILE_ACTIONS[main].label}
            </Button>
          )}
          <FileMenu file={file} except={main ? [main, "delete"] : ["delete"]} onAction={onAction} />
        </>
      }
      details={
        <Stack gap={28}>
          <SidePart title="Signatures">
            <FileSigning file={file} />
          </SidePart>
          <SidePart title="Details">
            <FileDetails
              file={file}
              onEdit={() => onAction("edit")}
              onEnd={() => onAction("end")}
              onDelete={() => onAction("delete")}
              onConfirm={onConfirm}
            />
          </SidePart>
          <SidePart title="History">
            <History file={file} />
          </SidePart>
        </Stack>
      }
      onPrevious={onPrevious}
      onNext={onNext}
      onClose={onClose}
    />
  );
};

const SidePart = ({ title, children }: { title: string; children: ReactNode }) => (
  <Stack gap="sm" component="section" aria-label={title}>
    <Title order={2} size="h6">
      {title}
    </Title>
    {children}
  </Stack>
);

const History = ({ file }: { file: EstateFile }) => (
  <Stack gap={6}>
    {getHistory(file).map(({ what, on }) => (
      <Group key={what} justify="space-between" gap="sm" wrap="nowrap">
        <Text size="sm">{what}</Text>
        <Text size="xs" c="dimmed" flex="none">
          {formatDay(on)}
        </Text>
      </Group>
    ))}
  </Stack>
);

/** The last thing first. */
export const getHistory = ({ addedBy, addedOn, signing }: EstateFile) => [
  ...(signing?.signers ?? [])
    .filter(({ on }) => on !== "")
    .map(({ name, state, on }) => ({
      what: `${name} ${state === "refused" ? "refused" : "signed"}`,
      on,
    }))
    .toReversed(),
  ...(signing && signing.signers.length > 0 ? [{ what: "Sent for signatures", on: addedOn }] : []),
  { what: `${addedBy} uploaded it`, on: addedOn },
];
