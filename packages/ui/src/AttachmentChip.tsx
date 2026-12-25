import { numberFormats } from "@graffiti/shared/format/format.js";
import type { NumberFormats } from "@graffiti/shared/format/format.js";
import type { FileUpload } from "@graffiti/shared/upload/fileUploads.ts";
import { UnstyledButton } from "@mantine/core";
import { CheckIcon, XIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { AppLink } from "./AppLink.tsx";
import { FileSize } from "./FileSize.tsx";
import { Mark } from "./Mark.tsx";
import { useTimeClock } from "./TimeProvider.tsx";
import { UploadRing } from "./UploadRing.tsx";

import classes from "./AttachmentChip.module.css";

/**
 * Something attached to a message or waiting in a composer: a file, an image, a comment on lines
 * of code. A small thumb with its kind's icon, the name (in monospace for a path), what it is or
 * how big in dimmed text, and a remove button while it can still be taken off.
 *
 * Given an `upload` (from `useFileUploads`), it shows the file sending: the thumb becomes its
 * `UploadRing`, the size becomes “4.1 of 14.2 MB”, Saving, or waiting, × cancels while it
 * sends, and a failed file says why with Retry beside ×, since one refused for what it is fails
 * however often it's sent.
 */
export function AttachmentChip({
  icon: KindIcon,
  name,
  meta,
  mono = false,
  href,
  onRemove,
  upload,
  onRetry,
  isPending = false,
}: {
  icon: Icon;
  name: string;
  /** After the name, dimmed: "84 KB", "comment", a quoted comment. An `upload` writes its own. */
  meta?: ReactNode | undefined;
  /** A path or code, in monospace: "src/upload.ts:42–58". */
  mono?: boolean | undefined;
  /** Where its name leads: the file itself. */
  href?: string | undefined;
  /** Takes it off, or cancels it while its `upload` is going. */
  onRemove?: (() => void) | undefined;
  upload?: FileUpload | undefined;
  /** Sends a failed `upload` again. */
  onRetry?: (() => void) | undefined;
  /** Its `upload` goes ahead of the message it's for, so × can still take it off once it's sent. */
  isPending?: boolean | undefined;
}) {
  const numbers = numberFormats(useTimeClock().region);
  const stage = upload?.stage;
  const failed = stage === "failed";
  const going = stage === "waiting" || stage === "sending" || stage === "saving";
  const remove = stage === "sent" && !isPending ? undefined : onRemove;
  return (
    <span className={classes.chip} data-failed={failed || undefined}>
      <UploadThumb upload={upload} icon={KindIcon} />
      {href === undefined ? (
        <span className={classes.name} data-mono={mono || undefined}>
          {name}
        </span>
      ) : (
        <AppLink href={href} className={classes.name} data-mono={mono || undefined}>
          {name}
        </AppLink>
      )}
      {(upload || meta) && (
        <span className={classes.meta}>{upload ? uploadMeta(upload, numbers) : meta}</span>
      )}
      {failed && onRetry && (
        <UnstyledButton className={classes.retry} aria-label={`Retry ${name}`} onClick={onRetry}>
          Retry
        </UnstyledButton>
      )}
      {remove && (
        <UnstyledButton
          className={classes.remove}
          aria-label={`${going && stage !== "waiting" ? "Cancel" : "Remove"} ${name}`}
          onClick={remove}
        >
          <XIcon size={12} />
        </UnstyledButton>
      )}
    </span>
  );
}

/** The file's kind as an `xs` mark, or how far its upload is once it's going. */
function UploadThumb({ upload, icon: KindIcon }: { upload: FileUpload | undefined; icon: Icon }) {
  if (upload === undefined || upload.stage === "waiting") {
    return (
      <Mark color="gray" size="xs">
        <KindIcon size={12} />
      </Mark>
    );
  }
  const failed = upload.stage === "failed";
  return (
    <span className={classes.thumb} aria-hidden>
      {upload.stage === "sent" ? (
        <CheckIcon size={12} weight="bold" color="var(--mantine-color-positive-6)" />
      ) : (
        <UploadRing value={failed ? 0 : upload.percent} failed={failed} />
      )}
    </span>
  );
}

function uploadMeta(upload: FileUpload, numbers: NumberFormats): ReactNode {
  switch (upload.stage) {
    case "waiting":
      return `Waiting to send ${numbers.fileSize(upload.totalBytes)}`;
    case "sending":
      return numbers.fileProgress(upload.sentBytes, upload.totalBytes);
    case "saving":
      return "Saving";
    case "failed":
      return upload.error ?? "Couldn’t send it.";
    case "sent":
      return <FileSize bytes={upload.totalBytes} />;
  }
}
