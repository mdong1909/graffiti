import { DOCUMENT_TITLE_MAX_LENGTH } from "@graffiti/shared/types/envelope/envelope-schema.ts";
import { removePdfExtension } from "@graffiti/shared/utils/envelope.ts";
import { DocumentName } from "@graffiti/ui/signing/DocumentName";

import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";

/** The document's name, renamed in place. Its PDF, which downloads and emails are named after, takes the same one. */
export const EnvelopeEditorTitle = () => {
  const { envelope, updateEnvelope, renamePdf, isEditable } = useCurrentEnvelopeEditor();

  const onRename = (title: string) => {
    updateEnvelope({
      data: {
        title,
      },
    });

    // Emails add `.pdf` to the file name themselves.
    const pdfTitle = removePdfExtension(title).trim();

    if (pdfTitle !== "") {
      renamePdf(pdfTitle);
    }
  };

  return (
    <DocumentName
      name={envelope.title}
      isEditable={isEditable}
      maxLength={DOCUMENT_TITLE_MAX_LENGTH}
      onRename={onRename}
    />
  );
};
