import { useFileUploads } from "@graffiti/client/upload/useFileUploads.ts";
import type { FileUploads } from "@graffiti/shared/upload/fileUploads.ts";
import { sendFile } from "@graffiti/shared/upload/sendFile.ts";
import { Notice } from "@graffiti/ui/Notice";
import { UploadButton } from "@graffiti/ui/UploadButton";
import { ActionIcon, Box, FileButton } from "@mantine/core";
import { UploadSimpleIcon } from "@phosphor-icons/react";
import { useEffect, useEffectEvent } from "react";
import { z } from "zod";

import { drawPreview } from "./draw-preview";

const ZUploadAnswerSchema = z.object({
  id: z.string(),
});

/** Sends files to the estate's files. `onUploaded` runs when a batch has stopped and at least one is in. */
export const useEstateFileUploads = (onUploaded: () => void) => {
  const uploads = useFileUploads({
    send: async (file, { signal, progress }) => {
      const preview = await drawPreview(file);

      await sendFile("/api/files/upload", {
        file,
        attachments: preview ? { preview } : {},
        signal,
        progress,
        answer: ZUploadAnswerSchema,
      });
    },
  });
  const { stage } = uploads.summary;

  const onStopped = useEffectEvent(() => {
    if (uploads.summary.sentFiles === 0) {
      return;
    }

    for (const upload of uploads.list) {
      if (upload.stage === "sent") {
        uploads.remove(upload.id);
      }
    }

    onUploaded();
  });

  useEffect(() => {
    if (stage === "sent" || stage === "failed") {
      onStopped();
    }
  }, [stage]);

  return uploads;
};

/** Picks PDFs and shows how far they are. On a phone it is an icon until there is something to say. */
export const FileUploadButton = ({ uploads }: { uploads: FileUploads }) => {
  const isIdle = uploads.summary.stage === "idle";

  return (
    <FileButton multiple accept="application/pdf" onChange={(files) => void uploads.add(files)}>
      {({ onClick }) => (
        <>
          <Box visibleFrom={isIdle ? "xs" : undefined}>
            <UploadButton
              uploads={uploads}
              icon={UploadSimpleIcon}
              size="compact-sm"
              onClick={onClick}
            >
              Upload
            </UploadButton>
          </Box>
          {isIdle && (
            <ActionIcon
              hiddenFrom="xs"
              size="lg"
              variant="filled"
              color="var(--mantine-primary-color-filled)"
              aria-label="Upload"
              onClick={onClick}
            >
              <UploadSimpleIcon size={18} />
            </ActionIcon>
          )}
        </>
      )}
    </FileButton>
  );
};

/** The files that didn't make it, and why. */
export const FailedUploads = ({ uploads }: { uploads: FileUploads }) =>
  uploads.list
    .filter(({ stage }) => stage === "failed")
    .map(({ id, file, error }) => (
      <Notice key={id} tone="danger" onDismiss={() => uploads.remove(id)}>
        {file.name}: {error}
      </Notice>
    ));
