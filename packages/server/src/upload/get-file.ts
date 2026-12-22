import { getStorageProvider } from "./providers/index.ts";

export type GetFileOptions = {
  data: string;
};

/**
 * Reads the file stored under `data`, an object key.
 */
export const getFileServerSide = async ({ data }: GetFileOptions) => {
  const file = await getStorageProvider().getFile(data);

  if (!file) {
    throw new Error(`Failed to get file "${data}": no object has that key`);
  }

  return file;
};
