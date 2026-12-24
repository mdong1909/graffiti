import { getDocumentUploadSizeLimit } from "@graffiti/shared/constants/app.ts";
import { ALLOWED_UPLOAD_MIME_TYPES } from "@graffiti/shared/constants/upload-mime-types.ts";
import { megabytesToBytes } from "@graffiti/shared/unit-convertions.ts";

export const ONE_PDF_ONLY = "Upload one PDF at a time";

/** Why these files can't be uploaded as a document, or null when they can. */
export const findUploadProblem = (
  files: Array<Pick<File, "name" | "type" | "size">>,
  sizeLimitMb = getDocumentUploadSizeLimit(),
): string | null => {
  if (!files.every(isAllowedType)) {
    return "Only PDF files are allowed";
  }

  if (files.length > 1) {
    return ONE_PDF_ONLY;
  }

  if (files.some((file) => file.size > megabytesToBytes(sizeLimitMb))) {
    return `File is larger than ${sizeLimitMb}MB`;
  }

  return null;
};

/** The file with the type the server requires, for a PDF taken by its extension alone. */
export const toTypedPdf = (file: File) =>
  file.type === PDF_TYPE ? file : new File([file], file.name, { type: PDF_TYPE });

// Some systems give a file no type, so its extension counts too, as in the file picker.
const isAllowedType = ({ name, type }: Pick<File, "name" | "type">) =>
  Object.entries(ALLOWED_UPLOAD_MIME_TYPES).some(
    ([mimeType, extensions]) =>
      type === mimeType || extensions.some((extension) => name.toLowerCase().endsWith(extension)),
  );

const PDF_TYPE = "application/pdf";
