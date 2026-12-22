import { getDocumentUploadSizeLimit } from "@graffiti/shared/constants/app.ts";
import { DEFAULT_DOCUMENT_TIME_ZONE, TIME_ZONES } from "@graffiti/shared/constants/time-zones.ts";
import { ALLOWED_UPLOAD_MIME_TYPES } from "@graffiti/shared/constants/upload-mime-types.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { TCreateEnvelopePayload } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";
import { formatDocumentsPath, formatTemplatesPath } from "@graffiti/shared/utils/teams.ts";
import { buildDropzoneRejectionDescription } from "@graffiti/ui/lib/handle-dropzone-rejection";
import { cn } from "@graffiti/ui/lib/utils";
import { Notice } from "@graffiti/ui/primitives/notice";
import { Loader, Text, Title } from "@mantine/core";
import { useRouter } from "@void/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { useDropzone } from "react-dropzone";
import type { FileRejection } from "react-dropzone";

import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";

import { uploadEnvelope } from "../envelope-files";
import { getUploadErrorMessage } from "../error-messages";

import classes from "./envelope.module.css";

export interface EnvelopeDropZoneWrapperProps {
  children: ReactNode;
  type: EnvelopeType;
  className?: string;
  isDisabled?: boolean;
}

export const EnvelopeDropZoneWrapper = ({
  children,
  type,
  className,
  isDisabled = false,
}: EnvelopeDropZoneWrapperProps) => {
  const team = useCurrentTeam();

  const router = useRouter();

  const [isLoading, setIsLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const userTimezone =
    TIME_ZONES.find((timezone) => timezone === Intl.DateTimeFormat().resolvedOptions().timeZone) ??
    DEFAULT_DOCUMENT_TIME_ZONE;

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

    setUploadError(`Upload failed: ${buildDropzoneRejectionDescription(fileRejections)}`);
  };
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: ALLOWED_UPLOAD_MIME_TYPES,
    multiple: true,
    maxSize: megabytesToBytes(getDocumentUploadSizeLimit()),
    onDrop: (files) => void onFileDrop(files),
    onDropRejected: onFileDropRejected,
    disabled: isDisabled,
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
