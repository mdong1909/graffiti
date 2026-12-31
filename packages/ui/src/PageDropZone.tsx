import { useWindowFileDrop } from "@graffiti/client/upload/useWindowFileDrop.ts";
import { Loader, Portal } from "@mantine/core";
import { UploadSimpleIcon, WarningCircleIcon } from "@phosphor-icons/react";

import classes from "./PageDropZone.module.css";

/**
 * Lets files be dropped anywhere in the window, header and sidebar included, for a page whose main
 * action is an upload. It draws nothing until files are dragged in; then the window gets an outline
 * and a light tint, and a pill at the bottom says what a drop will do. For one area of a page, use `FileDropZone` with `cover`.
 */
export function PageDropZone({
  onFiles,
  accept,
  disabled,
  overLabel = uploadLabel,
  refusedLabel = "That kind of file can’t be added here.",
  sendingLabel,
  previewOver,
}: {
  /** Every file dropped, ones of the wrong type among them included, so check each one here. */
  onFiles: (files: Array<File>) => void;
  /** As a file input's: `application/pdf`, `image/*`, `.har`. */
  accept?: string | undefined;
  disabled?: boolean | undefined;
  /** What the pill says while files it'll take are over it; 0 when the browser doesn't say how many. */
  overLabel?: ((count: number) => string) | undefined;
  /** What it says while only files it won't take are over it. */
  refusedLabel?: string | undefined;
  /** Given while the files are sent: the pill stays up saying this, and no more are taken. */
  sendingLabel?: string | undefined;
  /** Draws it as if this many files it takes were over it, for a preview like `/ui`'s. */
  previewOver?: number | undefined;
}) {
  const isSending = sendingLabel !== undefined;
  const dragged = useWindowFileDrop({ accept, disabled: disabled || isSending, onFiles });
  const drag =
    dragged ?? (previewOver === undefined ? null : { state: "over" as const, count: previewOver });

  if (!isSending && !drag) {
    return null;
  }

  return (
    <Portal>
      <div className={classes.outline} data-state={isSending ? "sending" : drag?.state}>
        <div className={classes.pill} role="status">
          {isSending ? (
            <Loader size={18} color="currentColor" />
          ) : drag?.state === "over" ? (
            <UploadSimpleIcon size={18} />
          ) : (
            <WarningCircleIcon size={18} weight="fill" />
          )}
          {isSending ? sendingLabel : drag?.state === "over" ? overLabel(drag.count) : refusedLabel}
        </div>
      </div>
    </Portal>
  );
}

function uploadLabel(count: number): string {
  if (count === 0) {
    return "Drop to upload";
  }
  return count === 1 ? "Drop to upload 1 file" : `Drop to upload ${count} files`;
}
