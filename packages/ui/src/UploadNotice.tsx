import type {
  FileCopyOf,
  FileUpload,
  FileUploads,
  FileUploadsSummary,
} from "@graffiti/shared/upload/fileUploads.ts";
import { ActionIcon, Button, CloseButton, Paper, Text } from "@mantine/core";
import {
  CheckCircleIcon,
  CopyIcon,
  FileIcon,
  UploadSimpleIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { OverlayHeader } from "./OverlayHeader.tsx";
import { UploadRing } from "./UploadRing.tsx";

import classes from "./UploadNotice.module.css";

/**
 * Files on their way, for an upload that goes on while people use the page: how far each one is, a way to
 * cancel it, and why one failed with a way to send it again. One that's already there says so, and can be sent
 * anyway or left. It draws nothing with no files, and can be dismissed once none are going. Hold it in a `CornerNotice`.
 */
export function UploadNotice({
  uploads,
  action,
  describeCopy = ({ name }) => `Already uploaded as ${name}`,
}: {
  uploads: Pick<FileUploads, "list" | "summary" | "retry" | "remove" | "clear">;
  /** Once at least one is in, such as a link to where they went. */
  action?: ReactNode | undefined;
  /** Says what a file is a copy of, such as with a link to that. */
  describeCopy?: ((copyOf: FileCopyOf) => ReactNode) | undefined;
}) {
  const { list, summary } = uploads;
  const isGoing = summary.stage === "sending" || summary.stage === "saving";

  if (summary.stage === "idle") {
    return null;
  }

  return (
    <Paper withBorder radius="lg" shadow="xl">
      <OverlayHeader
        icon={UploadSimpleIcon}
        title={<span role="status">{getUploadTitle(summary)}</span>}
        actions={!isGoing && summary.sentFiles > 0 && action}
        close={
          !isGoing && <CloseButton size="sm" aria-label="Dismiss" onClick={() => uploads.clear()} />
        }
      />
      <ul className={classes.list}>
        {list.map((upload) => (
          <UploadLine
            key={upload.id}
            upload={upload}
            describeCopy={describeCopy}
            onRetry={() => uploads.retry(upload.id)}
            onRemove={() => uploads.remove(upload.id)}
          />
        ))}
      </ul>
    </Paper>
  );
}

function UploadLine({
  upload,
  describeCopy,
  onRetry,
  onRemove,
}: {
  upload: FileUpload;
  describeCopy: (copyOf: FileCopyOf) => ReactNode;
  onRetry: () => void;
  onRemove: () => void;
}) {
  const { file, stage, copyOf } = upload;
  const isCopy = stage === "failed" && copyOf !== undefined;
  const hasFailed = stage === "failed" && !isCopy;

  return (
    <li className={classes.file}>
      <span className={classes.mark} aria-hidden>
        <UploadMark upload={upload} />
      </span>
      <div className={classes.about}>
        <Text size="sm" truncate title={file.name}>
          {file.name}
        </Text>
        <Text size="xs" c={hasFailed ? "red" : "dimmed"} className={classes.state}>
          {isCopy ? describeCopy(copyOf) : getUploadState(upload)}
        </Text>
      </div>
      {hasFailed && (
        <Button
          size="compact-xs"
          variant="default"
          aria-label={`Retry ${file.name}`}
          onClick={onRetry}
        >
          Retry
        </Button>
      )}
      {isCopy && (
        <Button
          size="compact-xs"
          variant="default"
          aria-label={`Upload anyway, ${file.name}`}
          onClick={onRetry}
        >
          Upload anyway
        </Button>
      )}
      {stage !== "sent" && !hasFailed && (
        <ActionIcon
          size="sm"
          variant="subtle"
          color="gray"
          aria-label={isCopy ? `Don’t upload ${file.name}` : `Cancel ${file.name}`}
          onClick={onRemove}
        >
          <XIcon size={14} />
        </ActionIcon>
      )}
    </li>
  );
}

function UploadMark({ upload }: { upload: FileUpload }) {
  if (upload.stage === "failed" && upload.copyOf) {
    return <CopyIcon size={18} color="var(--mantine-color-dimmed)" />;
  }

  switch (upload.stage) {
    case "waiting":
      return <FileIcon size={18} color="var(--mantine-color-dimmed)" />;
    case "sent":
      return <CheckCircleIcon size={18} weight="fill" color="var(--mantine-color-positive-6)" />;
    default:
      return <UploadRing value={upload.percent} failed={upload.stage === "failed"} />;
  }
}

function getUploadTitle({ stage, files, failedFiles, copiedFiles }: FileUploadsSummary): string {
  const count = files === 1 ? "1 file" : `${files} files`;

  if (stage === "failed") {
    const lostFiles = failedFiles - copiedFiles;

    if (lostFiles === 0) {
      return copiedFiles === files
        ? `${count} already uploaded`
        : `${copiedFiles} of ${count} already uploaded`;
    }

    return lostFiles === files
      ? `Couldn’t upload ${count}`
      : `Couldn’t upload ${lostFiles} of ${count}`;
  }

  return stage === "sent" ? `${count} uploaded` : `Uploading ${count}`;
}

function getUploadState({ stage, percent, error }: FileUpload): string {
  switch (stage) {
    case "waiting":
      return "Waiting";
    case "sending":
      return `${percent ?? 0}%`;
    case "saving":
      return "Saving";
    case "failed":
      return error ?? "Couldn’t upload it";
    case "sent":
      return "Uploaded";
  }
}
