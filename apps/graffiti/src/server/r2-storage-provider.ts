import type { StorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { buildStorageKey } from "@graffiti/server/upload/storage-key.ts";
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
