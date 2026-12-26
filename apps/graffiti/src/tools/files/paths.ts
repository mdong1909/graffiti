/** Every file. */
export const FILES_PATH = "/files";

/** The words the page shows the matches of. */
export const SEARCH_PARAM = "q";

/** The ids of the categories the page shows the files of, with commas between. */
export const CATEGORY_PARAM = "category";

/** The query parameter naming the file that's open. */
export const OPEN_FILE_PARAM = "file";

export const formatFilePath = (fileId: string) => `${FILES_PATH}?${OPEN_FILE_PARAM}=${fileId}`;

/** The id of the file an address opens, or null for one that opens something else. */
export const readFilePath = (path: string) =>
  path.startsWith(`${FILES_PATH}?`)
    ? new URLSearchParams(path.slice(FILES_PATH.length)).get(OPEN_FILE_PARAM)
    : null;

export const formatSearchPath = (words: string) =>
  `${FILES_PATH}?${new URLSearchParams({ [SEARCH_PARAM]: words }).toString()}`;

/** Where its request for signatures is written. */
export const formatFileEditPath = (fileId: string) => `${FILES_PATH}/${fileId}/edit`;

/** One version of a file, to read. A photo's too, whatever the address says. */
export const formatPdfPath = (pdfId: string) => `/api/files/pdf/${pdfId}`;

/** One version of a file, to keep. */
export const formatDownloadPath = (pdfId: string) => `${formatPdfPath(pdfId)}?download=1`;

export const formatPreviewPath = (pdfId: string) => `/api/files/preview/${pdfId}`;

/** The part of that picture a file's tile shows, much smaller to load. */
export const formatTilePicturePath = (pdfId: string) => `${formatPreviewPath(pdfId)}?for=tile`;
