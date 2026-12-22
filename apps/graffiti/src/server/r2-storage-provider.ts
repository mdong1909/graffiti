import type { StorageProvider } from "@graffiti/lib/universal/upload/providers";
import { buildStorageKey } from "@graffiti/lib/universal/upload/storage-key";
import { storage } from "void/storage";

export const r2StorageProvider: StorageProvider = {
  uploadFile: async ({ name, type, body }) => {
    const key = buildStorageKey(name);

    await storage.put(key, body, {
      httpMetadata: {
        contentType: type,
      },
    });

    return { key };
  },

  getFile: async (key) => {
    const object = await storage.get(key);

    if (!object) {
      return null;
    }

    return new Uint8Array(await object.arrayBuffer());
  },

  deleteFile: async (key) => {
    await storage.delete(key);
  },
};
