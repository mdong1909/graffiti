import { PDF } from "@libpdf/core";

import { AppError } from "../../errors/app-error";
import { createDocumentData } from "../../server-only/document-data/create-document-data";
import { normalizePdf } from "../../server-only/pdf/normalize-pdf";
import { logger } from "../../utils/logger";
import { toArrayBufferBytes } from "../bytes";
import { getStorageProvider } from "./providers";

type File = {
  name: string;
  type: string;
  arrayBuffer: () => Promise<ArrayBuffer | Uint8Array>;
};

/**
 * Uploads a document file to the appropriate storage location and creates
 * a document data record.
 */
export const putPdfFileServerSide = async (file: File, initialData?: string) => {
  const isEncryptedDocumentsAllowed = false; // Was feature flag.

  const arrayBuffer = await file.arrayBuffer();

  const pdf = await PDF.load(new Uint8Array(arrayBuffer)).catch((error: unknown) => {
    logger.error(
      `PDF upload parse error: ${error instanceof Error ? error.message : String(error)}`,
    );

    throw new AppError("INVALID_DOCUMENT_FILE");
  });

  if (!isEncryptedDocumentsAllowed && pdf.isEncrypted) {
    throw new AppError("INVALID_DOCUMENT_FILE");
  }

  if (!file.name.endsWith(".pdf")) {
    file.name = `${file.name}.pdf`;
  }

  const { data } = await putFileServerSide(file);

  const createdData = await createDocumentData({ data, initialData });

  return {
    documentData: createdData,
    filePageCount: pdf.getPageCount(),
  };
};

type PutNormalizedPdfFileOptions = {
  flattenForm?: boolean;
  initialData?: string;
};

/**
 * Uploads a pdf file and normalizes it.
 */
export const putNormalizedPdfFileServerSide = async (
  file: File,
  { initialData, ...normalizePdfOptions }: PutNormalizedPdfFileOptions = {},
) => {
  const buffer = Buffer.from(toArrayBufferBytes(await file.arrayBuffer()));

  const { pdf: normalized, pageCount } = await normalizePdf(buffer, normalizePdfOptions);

  const fileName = file.name.endsWith(".pdf") ? file.name : `${file.name}.pdf`;

  const uploadedFile = await putFileServerSide({
    name: fileName,
    type: "application/pdf",
    arrayBuffer: async () => normalized,
  });

  const documentData = await createDocumentData({
    data: uploadedFile.data,
    initialData,
  });

  return {
    documentData,
    filePageCount: pageCount,
  };
};

/**
 * Uploads a file to object storage and returns its key as `data`.
 */
export const putFileServerSide = async (file: File) => {
  const body = toArrayBufferBytes(await file.arrayBuffer());

  const { key } = await getStorageProvider().uploadFile({
    name: file.name,
    type: file.type,
    body,
  });

  return {
    data: key,
  };
};
