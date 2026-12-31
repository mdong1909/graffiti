import { acceptsType } from "@graffiti/shared/upload/accept.ts";
import { ActionIcon, Button, FileButton, Input, Paper, Select, Stack, Text } from "@mantine/core";
import {
  CheckCircleIcon,
  CircleIcon,
  UploadSimpleIcon,
  WarningCircleIcon,
  XIcon,
} from "@phosphor-icons/react";

import { FileDropZone } from "../FileDropZone.tsx";

import classes from "./FileRequirements.module.css";

export type GivenFile = {
  id: string;
  name: string;
  /** Which needed file it is, or null until someone says. */
  kind: string | null;
  /** Why it won't do, "Expired Dec 1". */
  problem?: string;
};

type FileRequirementsProps = {
  label: string;
  /** What each needed file is called. */
  needed: ReadonlyArray<string>;
  files: ReadonlyArray<GivenFile>;
  /** Files were added, for one needed file (replacing the one it has) or, with null, not sorted yet. */
  onAdd: (files: ReadonlyArray<File>, kind: string | null) => void;
  /** Someone said which needed file one is, replacing the one it has. */
  onSort: (id: string, kind: string) => void;
  onRemove: (id: string) => void;
  /** As a file input's. */
  accept?: string;
};

/**
 * The files a form needs, each marked as added, not good enough or missing. They can be added one by one,
 * or dropped all at once and then named.
 */
export const FileRequirements = ({
  label,
  needed,
  files,
  onAdd,
  onSort,
  onRemove,
  accept,
}: FileRequirementsProps) => (
  <Input.Wrapper label={label} labelElement="div">
    <Stack gap={8}>
      <FileDropZone
        accept={accept}
        onFiles={(added) =>
          onAdd(
            added.filter((file) => acceptsType(accept, file.type)),
            null,
          )
        }
      >
        Drop them all here, or add them one by one
      </FileDropZone>
      <Paper withBorder radius="md" className={classes.list}>
        {needed.map((kind) => (
          <NeededFile
            key={kind}
            kind={kind}
            file={files.find((file) => file.kind === kind)}
            accept={accept}
            onAdd={(file) => onAdd([file], kind)}
            onRemove={onRemove}
          />
        ))}
        {files.map(
          (file) =>
            file.kind === null && (
              <div key={file.id} className={classes.unsorted}>
                <Text size="sm" truncate>
                  {file.name}
                </Text>
                <Select
                  size="xs"
                  aria-label={`What ${file.name} is`}
                  placeholder="What is this?"
                  data={needed}
                  value={null}
                  onChange={(kind) => {
                    if (kind) {
                      onSort(file.id, kind);
                    }
                  }}
                />
                <RemoveButton file={file} onRemove={onRemove} />
              </div>
            ),
        )}
      </Paper>
    </Stack>
  </Input.Wrapper>
);

type NeededFileProps = {
  kind: string;
  file: GivenFile | undefined;
  accept: string | undefined;
  onAdd: (file: File) => void;
  onRemove: (id: string) => void;
};

const NeededFile = ({ kind, file, accept, onAdd, onRemove }: NeededFileProps) => (
  <div className={classes.needed}>
    <NeededFileIcon file={file} />
    <div>
      <Text size="sm">{kind}</Text>
      {file && (
        <Text size="xs" truncate c={file.problem ? "var(--mantine-color-error)" : "dimmed"}>
          {file.problem ?? file.name}
        </Text>
      )}
    </div>
    {file && !file.problem ? (
      <RemoveButton file={file} onRemove={onRemove} />
    ) : (
      <FileButton
        accept={accept}
        onChange={(added) => {
          if (added) {
            onAdd(added);
          }
        }}
      >
        {(props) => (
          <Button
            {...props}
            size="compact-xs"
            variant="default"
            leftSection={<UploadSimpleIcon size={12} weight="bold" />}
            aria-label={`${file ? "Replace" : "Add"} ${kind}`}
          >
            {file ? "Replace" : "Add"}
          </Button>
        )}
      </FileButton>
    )}
  </div>
);

const NeededFileIcon = ({ file }: { file: GivenFile | undefined }) => {
  if (!file) {
    return <CircleIcon size={16} color="var(--mantine-color-dimmed)" />;
  }

  if (file.problem) {
    return <WarningCircleIcon size={16} weight="fill" color="var(--mantine-color-red-text)" />;
  }

  return <CheckCircleIcon size={16} weight="fill" color="var(--mantine-color-positive-text)" />;
};

type RemoveButtonProps = {
  file: GivenFile;
  onRemove: (id: string) => void;
};

const RemoveButton = ({ file, onRemove }: RemoveButtonProps) => (
  <ActionIcon
    size="sm"
    variant="subtle"
    color="gray"
    aria-label={`Remove ${file.name}`}
    onClick={() => onRemove(file.id)}
  >
    <XIcon size={14} />
  </ActionIcon>
);
