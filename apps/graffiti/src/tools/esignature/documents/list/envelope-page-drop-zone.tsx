import { ALLOWED_UPLOAD_MIME_TYPES } from "@graffiti/shared/constants/upload-mime-types.ts";
import { PageDropZone } from "@graffiti/ui/PageDropZone";

import { useSession } from "~/client/auth/session";

import { findUploadProblem, toTypedPdf } from "../find-upload-problem";
import type { EnvelopeUpload } from "./use-envelope-upload";

/** Files dropped anywhere in the window upload as if they were picked with the upload button. */
export const EnvelopePageDropZone = ({
  upload: { isUploading, upload, refuse },
}: {
  upload: EnvelopeUpload;
}) => {
  const { user } = useSession();

  const onFiles = (files: Array<File>) => {
    const problem = findUploadProblem(files);

    if (problem) {
      refuse(problem);
      return;
    }

    void upload(files.map(toTypedPdf));
  };

  return (
    <PageDropZone
      accept={ACCEPT}
      disabled={!user.emailVerified}
      onFiles={onFiles}
      overLabel={dropLabel}
      refusedLabel="Only PDF files can be uploaded here"
      sendingLabel={isUploading ? "Uploading" : undefined}
    />
  );
};

const dropLabel = (count: number) => {
  if (count === 0) {
    return "Drop to upload";
  }

  return count === 1 ? "Drop to upload 1 PDF" : `Drop to upload ${count} PDFs as one document`;
};

const ACCEPT = Object.keys(ALLOWED_UPLOAD_MIME_TYPES).join(",");
