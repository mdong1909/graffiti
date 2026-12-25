import { Button, CloseButton, Text } from "@mantine/core";
import { DownloadSimpleIcon, ProhibitIcon, TrashIcon } from "@phosphor-icons/react";

import { downloadFiles } from "./download-files";
import type { FileRow } from "./views";

import classes from "./picked-files.module.css";

type PickedFilesProps = {
  /** At least one. */
  files: ReadonlyArray<FileRow>;
  canSend: boolean;
  onCancel: () => void;
  onDelete: () => void;
  onClear: () => void;
};

/** What can be done with every picked file at once. An action one of them can't take is off. */
export const PickedFiles = ({ files, canSend, onCancel, onDelete, onClear }: PickedFilesProps) => (
  <div className={classes.selection} role="group" aria-label="Actions for the picked files">
    <CloseButton size="sm" aria-label="Clear selection" onClick={onClear} />
    <Text size="sm" fw={500} aria-live="polite" className={classes.count}>
      {files.length} selected
    </Text>
    <Button
      size="compact-sm"
      variant="default"
      leftSection={<DownloadSimpleIcon size={14} />}
      onClick={() => void downloadFiles(files)}
    >
      Download
    </Button>
    {canSend && (
      <Button
        size="compact-sm"
        variant="default"
        leftSection={<ProhibitIcon size={14} />}
        disabled={!files.every(({ envelopeStatus }) => envelopeStatus === "PENDING")}
        onClick={onCancel}
      >
        Cancel
      </Button>
    )}
    <Button
      size="compact-sm"
      variant="default"
      leftSection={<TrashIcon size={14} />}
      disabled={!files.every(({ canDelete }) => canDelete)}
      onClick={onDelete}
    >
      Delete
    </Button>
  </div>
);
