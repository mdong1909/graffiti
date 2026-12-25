export const FILES_PATH = "/files";

/** The query parameter naming the file that's open. */
export const OPEN_FILE_PARAM = "file";

export const formatFilePath = (fileId: string) => `${FILES_PATH}?${OPEN_FILE_PARAM}=${fileId}`;

/** Where its request for signatures is written. */
export const formatFileEditPath = (fileId: string) => `${FILES_PATH}/${fileId}/edit`;
