import { EnvelopeType } from "@graffiti/db/enums";
import { getDocumentUploadSizeLimit } from "@graffiti/lib/constants/app";
import { DEFAULT_DOCUMENT_TIME_ZONE, TIME_ZONES } from "@graffiti/lib/constants/time-zones";
import { ALLOWED_UPLOAD_MIME_TYPES } from "@graffiti/lib/constants/upload-mime-types";
import { AppError } from "@graffiti/lib/errors/app-error";
import type { TCreateEnvelopePayload } from "@graffiti/lib/types/envelope/create-envelope";
import { megabytesToBytes } from "@graffiti/lib/universal/unit-convertions";
import { formatDocumentsPath, formatTemplatesPath } from "@graffiti/lib/utils/teams";
import { buildDropzoneRejectionDescription } from "@graffiti/ui/lib/handle-dropzone-rejection";
import { cn } from "@graffiti/ui/lib/utils";
import { Notice } from "@graffiti/ui/primitives/notice";
import { Loader, Text, Title } from "@mantine/core";
import { useRouter } from "@void/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { ErrorCode as DropzoneErrorCode, useDropzone } from "react-dropzone";
import type { FileRejection } from "react-dropzone";

import { uploadEnvelope } from "~/client/envelope/envelope-files";
import { toHref } from "~/client/href";
import { useCurrentTeam } from "~/providers/team";
import { getUploadErrorMessage } from "~/utils/error-messages";

import classes from "./envelope.module.css";

export interface EnvelopeDropZoneWrapperProps {
  children: ReactNode;
  type: EnvelopeType;
  className?: string;
}

export const EnvelopeDropZoneWrapper = ({
  children,
  type,
  className,
}: EnvelopeDropZoneWrapperProps) => {
  const team = useCurrentTeam();

  const router = useRouter();

  const [isLoading, setIsLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const userTimezone =
    TIME_ZONES.find((timezone) => timezone === Intl.DateTimeFormat().resolvedOptions().timeZone) ??
    DEFAULT_DOCUMENT_TIME_ZONE;

  const { envelopeItemCount: maximumEnvelopeItemCount } = team.teamClaim;

  const onFileDrop = async (files: Array<File>) => {
    setUploadError(null);

    try {
      setIsLoading(true);

      const payload = {
        type,
        title: files[0].name,
        meta: {
          timezone: userTimezone,
        },
      } satisfies TCreateEnvelopePayload;

      const { id } = await uploadEnvelope({ teamId: team.id, payload, files });

      const pathPrefix =
        type === EnvelopeType.DOCUMENT
          ? formatDocumentsPath(team.url)
          : formatTemplatesPath(team.url);

      const aiQueryParam = team.preferences.aiFeaturesEnabled ? "?ai=true" : "";

      await router.visit(toHref(`${pathPrefix}/${id}/edit${aiQueryParam}`));
    } catch (error_) {
      const error = AppError.parseError(error_);

      const errorMessage = getUploadErrorMessage(error.code);

      setUploadError(errorMessage.description);
    } finally {
      setIsLoading(false);
    }
  };

  const onFileDropRejected = (fileRejections: Array<FileRejection>) => {
    if (!fileRejections.length) {
      return;
    }

    const maxItemsReached = fileRejections.some((fileRejection) =>
      fileRejection.errors.some((error) => error.code === DropzoneErrorCode.TooManyFiles),
    );

    if (maxItemsReached) {
      setUploadError(
        maximumEnvelopeItemCount === 1
          ? `You cannot upload more than ${maximumEnvelopeItemCount} item per envelope.`
          : `You cannot upload more than ${maximumEnvelopeItemCount} items per envelope.`,
      );

      return;
    }

    setUploadError(`Upload failed: ${buildDropzoneRejectionDescription(fileRejections)}`);
  };
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: ALLOWED_UPLOAD_MIME_TYPES,
    multiple: true,
    maxSize: megabytesToBytes(getDocumentUploadSizeLimit()),
    maxFiles: maximumEnvelopeItemCount,
    onDrop: (files) => void onFileDrop(files),
    onDropRejected: onFileDropRejected,
    noClick: true,
    noDragEventsBubbling: true,
  });

  return (
    <div {...getRootProps()} className={cn(classes.dropZone, className)}>
      <input {...getInputProps()} />

      {uploadError && (
        <Notice
          tone="danger"
          onDismiss={() => setUploadError(null)}
          className={classes.uploadError}
        >
          {uploadError}
        </Notice>
      )}

      {children}

      {isDragActive && (
        <div className={classes.dragOverlay}>
          <div className={classes.dragOverlayContent}>
            <Title order={2} fz="1.5rem" fw={600}>
              {type === EnvelopeType.DOCUMENT ? <>Upload Document</> : <>Upload Template</>}
            </Title>

            <Text mt="md" size="md" c="dimmed">
              Drag and drop your document here
            </Text>
          </div>
        </div>
      )}

      {isLoading && (
        <div className={classes.loadingOverlay}>
          <div className={classes.loadingOverlayContent}>
            <Loader size={48} />
            <Text mt="xl" fw={500}>
              Uploading
            </Text>
          </div>
        </div>
      )}
    </div>
  );
};
