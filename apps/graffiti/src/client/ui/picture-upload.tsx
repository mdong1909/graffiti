import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Button } from "@mantine/core";
import { useState } from "react";
import { ErrorCode, useDropzone } from "react-dropzone";
import { match } from "ts-pattern";

import { AVATAR_MAX_BYTES } from "~/shared/avatar";

type PictureUploadOptions = {
  /** Saves the picture, or removes it when there is none. */
  onSave: (file: File | null) => Promise<PendingActionOutcome>;
  /** What to say when it couldn't. */
  failure: string;
};

/** Uploads or removes a picture at once. Draw its `PictureButtons`, and its `error` where it fits. */
export const usePictureUpload = ({ onSave, failure }: PictureUploadOptions) => {
  const [fileError, setFileError] = useState<string | null>(null);
  const save = usePendingAction(onSave, { failure });

  const { getInputProps, open } = useDropzone({
    // It only picks files here. Left on, it takes every drop on the page from the app's own drop zone.
    preventDropOnDocument: false,
    maxSize: AVATAR_MAX_BYTES,
    accept: {
      "image/*": [".png", ".jpg", ".jpeg"],
    },
    multiple: false,
    noClick: true,
    noDrag: true,
    noKeyboard: true,
    onDropAccepted: ([file]) => {
      setFileError(null);
      save.run(file);
    },
    onDropRejected: ([file]) => {
      setFileError(
        match(file.errors[0].code)
          .with(ErrorCode.FileTooLarge, () => "Uploaded file is too large")
          .with(ErrorCode.FileTooSmall, () => "Uploaded file is too small")
          .with(ErrorCode.FileInvalidType, () => "Uploaded file not an allowed file type")
          .otherwise(() => "An unknown error occurred"),
      );
    },
  });

  return {
    error: fileError ?? save.error,
    isSaving: save.pending,
    getInputProps,
    pick: open,
    remove: () => {
      setFileError(null);
      save.run(null);
    },
  };
};

type PictureButtonsProps = {
  upload: ReturnType<typeof usePictureUpload>;
  /** There is one to remove. */
  hasPicture: boolean;
};

export const PictureButtons = ({ upload, hasPicture }: PictureButtonsProps) => (
  <>
    {hasPicture && (
      <Button
        variant="subtle"
        color="gray"
        size="xs"
        disabled={upload.isSaving}
        onClick={upload.remove}
      >
        Remove
      </Button>
    )}
    <LoadingButton
      variant="default"
      size="xs"
      loading={upload.isSaving}
      loadingLabel="Saving…"
      onClick={upload.pick}
    >
      Upload
    </LoadingButton>
    <input {...upload.getInputProps()} />
  </>
);
