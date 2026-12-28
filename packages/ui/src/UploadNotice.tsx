import type {
  FileCopyOf,
  FileUpload,
  FileUploads,
  FileUploadsSummary,
} from "@graffiti/shared/upload/fileUploads.ts";
import { ActionIcon, Button, CloseButton, Paper, Text } from "@mantine/core";
import {
  CheckCircleIcon,
  FileIcon,
  UploadSimpleIcon,
  WarningIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { FileSummary } from "./files/FileSummary.tsx";
import { OverlayHeader } from "./OverlayHeader.tsx";
import { UploadRing } from "./UploadRing.tsx";

import classes from "./UploadNotice.module.css";

/**
 * Files on their way, for an upload that goes on while people use the page: how far each one is, a way to
 * cancel it, and why one failed with a way to send it again. It draws nothing with no files, and can be dismissed
 * once none are going. Ones that are already there turn it orange, and it stays until each is skipped or sent
 * anyway. Hold it in a `CornerNotice`.
 */
export function UploadNotice({
  uploads,
  action,
  place = "there",
  renderCopy = ({ name }) => <FileSummary name={name} />,
}: {
  uploads: Pick<FileUploads, "list" | "summary" | "retry" | "remove" | "clear">;
  /** Once at least one is in, such as a link to where they went. */
  action?: ReactNode | undefined;
  /** Where they go, as in “This file is already in Files”. */
  place?: string | undefined;
  /** What a file is a copy of, such as a `FileSummary` with its picture and a link to it. */
  renderCopy?: ((copyOf: FileCopyOf) => ReactNode) | undefined;
}) {
  const { list, summary } = uploads;
  const isGoing = summary.stage === "sending" || summary.stage === "saving";
  const copies = list.flatMap((upload) =>
    upload.stage === "failed" && upload.copyOf ? [{ upload, copyOf: upload.copyOf }] : [],
  );

  if (summary.stage === "idle") {
    return null;
  }

  const renderLines = (lines: ReadonlyArray<FileUpload>) => (
    <ul className={classes.list}>
      {lines.map((upload) => (
        <UploadLine
          key={upload.id}
          upload={upload}
          onRetry={() => uploads.retry(upload.id)}
          onRemove={() => uploads.remove(upload.id)}
        />
      ))}
    </ul>
  );

  if (copies.length > 0) {
    const others = list.filter((upload) => !copies.some((copy) => copy.upload === upload));
    const areOthersSent = others.every(({ stage }) => stage === "sent");

    return (
      <Paper withBorder radius="lg" shadow="xl" className={classes.warning}>
        <div className={classes.warningTitle}>
          <WarningIcon size={20} weight="fill" aria-hidden />
          <Text role="alert" fw={600} size="sm" flex={1}>
            {copies.length === 1
              ? `This file is already ${place}`
              : `${copies.length} files are already ${place}`}
          </Text>
          {copies.length > 1 && (
            <Button
              size="compact-xs"
              variant="transparent"
              c="inherit"
              onClick={() => {
                for (const { upload } of copies) {
                  uploads.remove(upload.id);
                }
              }}
            >
              Skip all
            </Button>
          )}
        </div>
        <ul className={classes.copies}>
          {copies.map(({ upload, copyOf }) => (
            <li key={upload.id} className={classes.copy}>
              {renderCopy(copyOf)}
              <div className={classes.answers}>
                <Button
                  size="xs"
                  variant="default"
                  aria-label={`Upload anyway, ${upload.file.name}`}
                  onClick={() => uploads.retry(upload.id)}
                >
                  Upload anyway
                </Button>
                <Button
                  size="xs"
                  aria-label={`Skip ${upload.file.name}`}
                  onClick={() => uploads.remove(upload.id)}
                >
                  Skip
                </Button>
              </div>
            </li>
          ))}
        </ul>
        {others.length > 0 &&
          (areOthersSent ? (
            <div className={classes.others}>
              <Text size="xs" c="dimmed" flex={1}>
                {`${others.length} other ${others.length === 1 ? "file" : "files"} uploaded`}
              </Text>
              {action}
            </div>
          ) : (
            renderLines(others)
          ))}
      </Paper>
    );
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
      {renderLines(list)}
    </Paper>
  );
}

function UploadLine({
  upload,
  onRetry,
  onRemove,
}: {
  upload: FileUpload;
  onRetry: () => void;
  onRemove: () => void;
}) {
  const { file, stage } = upload;
  const hasFailed = stage === "failed";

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
          {getUploadState(upload)}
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
      {stage !== "sent" && !hasFailed && (
        <ActionIcon
          size="sm"
          variant="subtle"
          color="gray"
          aria-label={`Cancel ${file.name}`}
          onClick={onRemove}
        >
          <XIcon size={14} />
        </ActionIcon>
      )}
    </li>
  );
}

function UploadMark({ upload }: { upload: FileUpload }) {
  switch (upload.stage) {
    case "waiting":
      return <FileIcon size={18} color="var(--mantine-color-dimmed)" />;
    case "sent":
      return <CheckCircleIcon size={18} weight="fill" color="var(--mantine-color-positive-6)" />;
    default:
      return <UploadRing value={upload.percent} failed={upload.stage === "failed"} />;
  }
}

function getUploadTitle({ stage, files, failedFiles }: FileUploadsSummary): string {
  const count = files === 1 ? "1 file" : `${files} files`;

  if (stage === "failed") {
    return failedFiles === files
      ? `Couldn’t upload ${count}`
      : `Couldn’t upload ${failedFiles} of ${count}`;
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
