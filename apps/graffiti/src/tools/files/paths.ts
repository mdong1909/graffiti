/** Home, which is every file. */
export const FILES_PATH = "/";

/** The words home shows the matches of. */
export const SEARCH_PARAM = "q";

/** The query parameter naming the file that's open. */
export const OPEN_FILE_PARAM = "file";

export const formatFilePath = (fileId: string) => `${FILES_PATH}?${OPEN_FILE_PARAM}=${fileId}`;

export const formatSearchPath = (words: string) =>
  `${FILES_PATH}?${new URLSearchParams({ [SEARCH_PARAM]: words }).toString()}`;

/** Where its request for signatures is written. */
export const formatFileEditPath = (fileId: string) => `/files/${fileId}/edit`;

/** One version of a file, as a PDF to keep. */
export const formatDownloadPath = (pdfId: string) => `/api/files/pdf/${pdfId}?download=1`;

export const formatPreviewPath = (pdfId: string) => `/api/files/preview/${pdfId}`;
