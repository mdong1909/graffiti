import { useLooksBusy } from "@graffiti/client/loading/useLooksBusy.ts";
import type { FileUploads, FileUploadsSummary } from "@graffiti/shared/upload/fileUploads.ts";
import { Button, VisuallyHidden } from "@mantine/core";
import type { ButtonProps } from "@mantine/core";
import { ArrowClockwiseIcon, CheckIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useEffect, useEffectEvent, useRef } from "react";

import classes from "./UploadButton.module.css";

/**
 * The button that sends files, saying how far they are: it fills behind its label as bytes go
 * (“Sending 44%”, “Sending 2 of 3 (44%)”), shows “Saving…” with a sheen once they're sent or
 * when they can't be counted, “Retry 1 failed” when a file didn't make it (a click sends the
 * failed ones again), and `sentLabel` with a check once everything is in.
 *
 * With `waits`, the files send on their own (images added to an editor) and the button acts
 * after them: while they go it reads “Post when 1 image finishes”, and a click then runs
 * `onClick` once they've all been stored, never before.
 *
 * `loading` spins it, saying “Sending…”, for a step before the files send, like the message they're
 * attached to.
 */
export function UploadButton({
  uploads,
  children,
  onClick,
  sentLabel = children,
  icon: LeadIcon,
  waits = false,
  loading = false,
  disabled = false,
  size,
}: {
  uploads: FileUploads;
  /** The button's own label, shown when nothing is sending. */
  children: string;
  onClick?: (() => void) | undefined;
  /** Once every file is in: “Sent”, “Added :cat_vibing:”. */
  sentLabel?: string | undefined;
  icon?: Icon | undefined;
  waits?: boolean | undefined;
  loading?: boolean | undefined;
  disabled?: boolean | undefined;
  size?: ButtonProps["size"];
}) {
  const { summary } = uploads;
  const looksBusy = useLooksBusy(loading);
  const going = summary.stage === "sending" || summary.stage === "saving";
  // Clicked while waiting: acts once the files stop going, after the page has rendered what
  // they left, so `onClick` reads the Markdown with the stored images.
  const armed = useRef(false);
  const act = useEffectEvent(() => {
    if (uploads.summary.failedFiles === 0) {
      onClick?.();
    }
  });
  useEffect(() => {
    if (!going && armed.current) {
      armed.current = false;
      act();
    }
  }, [going]);

  const shown = waits && summary.stage === "sent" ? "idle" : summary.stage;
  const label =
    waits && going
      ? waitingLabel(children, uploads)
      : shown === "sending"
        ? sendingLabel(summary)
        : shown === "saving"
          ? "Saving…"
          : shown === "failed"
            ? `Retry ${summary.failedFiles} failed`
            : shown === "sent"
              ? sentLabel
              : looksBusy
                ? "Sending…"
                : children;
  const icon =
    shown === "failed" ? (
      <ArrowClockwiseIcon size={14} />
    ) : shown === "sent" ? (
      <CheckIcon size={14} />
    ) : shown === "idle" && LeadIcon ? (
      <LeadIcon size={14} />
    ) : null;
  const busy = going || loading;
  return (
    <Button
      className={classes.button}
      {...(size !== undefined && { size })}
      data-failed={shown === "failed" || undefined}
      {...(shown === "sent" && { color: "positive" })}
      leftSection={icon}
      loading={loading}
      disabled={disabled && !busy && shown !== "failed"}
      aria-busy={busy}
      onClick={() => {
        if (shown === "failed") {
          void uploads.retryFailed();
        } else if (waits && going) {
          armed.current = true;
        } else if (!busy && shown !== "sent") {
          onClick?.();
        }
      }}
    >
      {shown === "sending" && summary.percent !== null && (
        <span className={classes.fill} style={{ width: `${summary.percent}%` }} />
      )}
      {shown === "saving" && <span className={classes.sheen} />}
      {label}
      <VisuallyHidden aria-live="polite">{announcement(summary)}</VisuallyHidden>
    </Button>
  );
}

function sendingLabel(summary: FileUploadsSummary): string {
  const percent = summary.percent === null ? "" : `${summary.percent}%`;
  if (summary.files === 1) {
    return `Sending ${percent}`.trim();
  }
  const at = Math.min(summary.sentFiles + 1, summary.files);
  const sending = `Sending ${at} of ${summary.files}`;
  return percent ? `${sending} (${percent})` : sending;
}

/** “Post when 1 image finishes”: what's left, as images when they all are. */
function waitingLabel(label: string, uploads: FileUploads): string {
  const left = uploads.list.filter(
    (upload) => upload.stage !== "sent" && upload.stage !== "failed",
  );
  const images = left.every((upload) => upload.file.type.startsWith("image/"));
  const noun = images ? "image" : "file";
  return left.length === 1
    ? `${label} when 1 ${noun} finishes`
    : `${label} when ${left.length} ${noun}s finish`;
}

/** What a screen reader hears as sending starts, a file fails, and everything is in. */
function announcement(summary: FileUploadsSummary): string {
  switch (summary.stage) {
    case "sending":
      return summary.files === 1 ? "Sending 1 file" : `Sending ${summary.files} files`;
    case "failed":
      return `${summary.failedFiles} of ${summary.files} didn’t send`;
    case "sent":
      return summary.files === 1 ? "1 file sent" : `All ${summary.files} files sent`;
    default:
      return "";
  }
}
