import type { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";

import { useSession } from "~/client/auth/session";
import { DocumentUploadButton } from "~/tools/esignature/documents/document-upload-button";
import { buildDropzoneRejectionDescription } from "~/tools/esignature/documents/handle-dropzone-rejection";

import type { EnvelopeUpload } from "./use-envelope-upload";

import classes from "./envelope.module.css";

export type EnvelopeUploadButtonProps = {
  type: EnvelopeType;
  upload: EnvelopeUpload;
};

/** The upload button and, when an upload fails, why: two items of the list's toolbar. */
export const EnvelopeUploadButton = ({
  type,
  upload: { isUploading, uploadError, upload, refuse },
}: EnvelopeUploadButtonProps) => {
  const { user } = useSession();

  const disabledMessage = user.emailVerified ? undefined : "Verify your email to upload documents.";

  return (
    <>
      <DocumentUploadButton
        className={classes.uploadButton}
        loading={isUploading}
        disabled={!user.emailVerified}
        disabledMessage={disabledMessage}
        onDrop={upload}
        onDropRejected={(fileRejections) =>
          refuse(buildDropzoneRejectionDescription(fileRejections))
        }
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
