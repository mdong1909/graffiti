import type { FileUpload } from "@graffiti/shared/upload/fileUploads.ts";
import { Button, Loader, Tooltip, UnstyledButton } from "@mantine/core";
import { WarningCircleIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { UploadRing } from "./UploadRing.tsx";

import classes from "./PhotoUploadOverlay.module.css";

/**
 * Over a photo or icon being replaced: while its `upload` goes, the new picture dims under its
 * ring and percentage, or the spinner and Saving when the bytes can't be counted (a fate
 * mutation). If it fails, the picked picture stays with Retry on it. Cancel shows on hover or
 * focus when `onCancel` is given; leave it out for a send that can't be stopped once it's
 * started. The veil has the avatar's corner, which a team's icon and an editor's image share.
 */
export function PhotoUploadOverlay({
  upload,
  onRetry,
  onCancel,
  children,
}: {
  upload: FileUpload | null | undefined;
  onRetry?: (() => void) | undefined;
  onCancel?: (() => void) | undefined;
  /** The picture, at its size. */
  children: ReactNode;
}) {
  const stage = upload?.stage;
  const failed = stage === "failed";
  const going = stage === "waiting" || stage === "sending" || stage === "saving";
  return (
    <span className={classes.photo}>
      {children}
      {failed && (
        <Tooltip label={upload?.error} disabled={!upload?.error}>
          <UnstyledButton className={classes.veil} data-failed onClick={onRetry}>
            <WarningCircleIcon size={22} weight="fill" />
            Retry
          </UnstyledButton>
        </Tooltip>
      )}
      {going && (
        <span className={classes.veil} role="status">
          {upload?.percent === null || upload?.percent === undefined ? (
            <>
              <Loader size={20} color="white" />
              Saving
            </>
          ) : (
            <>
              <UploadRing value={upload.percent} size={34} color="white" />
              {upload.percent}%
            </>
          )}
        </span>
      )}
      {going && onCancel && (
        <Button
          className={classes.cancel}
          size="compact-xs"
          variant="white"
          color="dark"
          onClick={onCancel}
        >
          Cancel
        </Button>
      )}
    </span>
  );
}
