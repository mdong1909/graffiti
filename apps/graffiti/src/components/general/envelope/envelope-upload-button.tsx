import { EnvelopeType } from "@graffiti/db/enums";
import { useSession } from "@graffiti/lib/client-only/providers/session";
import { TIME_ZONES } from "@graffiti/lib/constants/time-zones";
import { AppError } from "@graffiti/lib/errors/app-error";
import type { TCreateEnvelopePayload } from "@graffiti/lib/types/envelope/create-envelope";
import { logger } from "@graffiti/lib/utils/logger";
import { formatDocumentsPath, formatTemplatesPath } from "@graffiti/lib/utils/teams";
import { buildDropzoneRejectionDescription } from "@graffiti/ui/lib/handle-dropzone-rejection";
import { cn } from "@graffiti/ui/lib/utils";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import { DocumentUploadButton } from "@graffiti/ui/primitives/document-upload-button";
import { useRouter } from "@void/react";
import { useState } from "react";
import { ErrorCode as DropzoneErrorCode } from "react-dropzone";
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

  const { envelopeItemCount: maximumEnvelopeItemCount } = team.teamClaim;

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

  return (
    <div className={cn(classes.uploadButton, className)}>
      <DocumentUploadButton
        loading={isLoading}
        disabled={!user.emailVerified}
        disabledMessage={disabledMessage}
        onDrop={onFileDrop}
        onDropRejected={onFileDropRejected}
        type={type}
        maxFiles={maximumEnvelopeItemCount}
      />

      <ControlNote>{uploadError}</ControlNote>
    </div>
  );
};
