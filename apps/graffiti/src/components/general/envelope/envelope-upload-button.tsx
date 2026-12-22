import { TIME_ZONES } from "@graffiti/shared/constants/time-zones.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { TCreateEnvelopePayload } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { formatDocumentsPath, formatTemplatesPath } from "@graffiti/shared/utils/teams.ts";
import { buildDropzoneRejectionDescription } from "@graffiti/ui/lib/handle-dropzone-rejection";
import { cn } from "@graffiti/ui/lib/utils";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { DocumentUploadButton } from "@graffiti/ui/primitives/document-upload-button";
import { useSession } from "@graffiti/ui/providers/session";
import { useRouter } from "@void/react";
import { useState } from "react";
import type { FileRejection } from "react-dropzone";

import { uploadEnvelope } from "~/client/envelope/envelope-files";
import { toHref } from "~/client/href";
import { useCurrentTeam } from "~/providers/team";
import { getUploadErrorMessage } from "~/utils/error-messages";

import classes from "./envelope.module.css";

export type EnvelopeUploadButtonProps = {
  className?: string;
  type: EnvelopeType;
};

/**
 * Upload an envelope
 */
export const EnvelopeUploadButton = ({ className, type }: EnvelopeUploadButtonProps) => {
  const { user } = useSession();
  const team = useCurrentTeam();

  const router = useRouter();

  const userTimezone = TIME_ZONES.find(
    (timezone) => timezone === Intl.DateTimeFormat().resolvedOptions().timeZone,
  );

  const [isLoading, setIsLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const disabledMessage = user.emailVerified ? undefined : "Verify your email to upload documents.";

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

      const { id } = await uploadEnvelope({ teamId: team.id, payload, files }).catch(
        (error: unknown) => {
          logger.error(error);

          throw error;
        },
      );

      const pathPrefix =
        type === EnvelopeType.DOCUMENT
          ? formatDocumentsPath(team.url)
          : formatTemplatesPath(team.url);

      const aiQueryParam = team.preferences.aiFeaturesEnabled ? "?ai=true" : "";

      await router.visit(toHref(`${pathPrefix}/${id}/edit${aiQueryParam}`));
    } catch (error_) {
      const error = AppError.parseError(error_);

      logger.error(error_);

      const errorMessage = getUploadErrorMessage(error.code);

      setUploadError(errorMessage.description);
    } finally {
      setIsLoading(false);
    }
  };

  const onFileDropRejected = (fileRejections: Array<FileRejection>) => {
    setUploadError(`Upload failed: ${buildDropzoneRejectionDescription(fileRejections)}`);
  };

  return (
    <div className={cn(classes.uploadButton, className)}>
      <DocumentUploadButton
        loading={isLoading}
        disabled={!user.emailVerified}
        disabledMessage={disabledMessage}
        onDrop={onFileDrop}
        onDropRejected={onFileDropRejected}
        type={type}
      />

      <ControlNote>{uploadError}</ControlNote>
    </div>
  );
};
