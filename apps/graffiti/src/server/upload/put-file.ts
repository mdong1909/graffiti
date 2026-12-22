import { toBuffer } from "@graffiti/server/buffer.ts";
import { normalizePdf } from "@graffiti/server/pdf/normalize-pdf.ts";
import { getStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { toArrayBufferBytes } from "@graffiti/shared/bytes.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { PDF } from "@libpdf/core";

import { createDocumentData } from "../document-data/create-document-data";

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
  const buffer = toBuffer(toArrayBufferBytes(await file.arrayBuffer()));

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
