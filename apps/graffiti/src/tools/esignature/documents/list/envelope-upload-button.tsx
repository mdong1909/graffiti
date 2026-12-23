import { TIME_ZONES } from "@graffiti/shared/constants/time-zones.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { TCreateEnvelopePayload } from "@graffiti/shared/types/envelope/create-envelope.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { useRouter } from "@void/react";
import { useState } from "react";
import type { FileRejection } from "react-dropzone";

import { useSession } from "~/client/auth/session";
import { useCurrentTeam } from "~/client/team/team-provider";
import { toHref } from "~/client/url/href";
import { DocumentUploadButton } from "~/tools/esignature/documents/document-upload-button";
import { buildDropzoneRejectionDescription } from "~/tools/esignature/documents/handle-dropzone-rejection";
import { formatDocumentEditPath } from "~/tools/esignature/paths";

import { uploadEnvelope } from "../envelope-files";
import { getUploadErrorMessage } from "../error-messages";

import classes from "./envelope.module.css";

export type EnvelopeUploadButtonProps = {
  type: EnvelopeType;
};

/** The upload button and, when an upload fails, why: two items of the list's toolbar. */
export const EnvelopeUploadButton = ({ type }: EnvelopeUploadButtonProps) => {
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

      const aiQueryParam = team.preferences.aiFeaturesEnabled ? "?ai=true" : "";

      await router.visit(toHref(`${formatDocumentEditPath(id)}${aiQueryParam}`));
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
    <>
      <DocumentUploadButton
        className={classes.uploadButton}
        loading={isLoading}
        disabled={!user.emailVerified}
        disabledMessage={disabledMessage}
        onDrop={onFileDrop}
        onDropRejected={onFileDropRejected}
        type={type}
      />

      {uploadError && (
        <div className={classes.uploadNote}>
          <ControlNote>{uploadError}</ControlNote>
        </div>
      )}
    </>
  );
};
