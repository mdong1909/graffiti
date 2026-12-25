import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";

import { listSeedStorageObjects } from "../../../db/seed/storage-objects";

/**
 * Stores uploads in this process, beside the PDFs that seeded rows point at. For tests, with `createTestDb()`.
 */
export const keepFilesInMemory = () => {
  const files = new Map<string, Uint8Array>();

  setStorageProvider({
    uploadFile: async ({ name, body }) => {
      const key = `test/${files.size}/${name}`;

      files.set(key, new Uint8Array(body));

      return { key };
    },
    getFile: async (key) => {
      const file =
        files.get(key) ?? listSeedStorageObjects().find((seed) => seed.key === key)?.body;

      return file ? new Uint8Array(file) : null;
    },
    deleteFile: async (key) => {
      files.delete(key);
    },
  });
};
