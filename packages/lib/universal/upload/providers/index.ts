import type { StorageProvider } from "./storage-provider";

export type { StorageProvider } from "./storage-provider";

let registered: StorageProvider | null = null;

export const setStorageProvider = (provider: StorageProvider) => {
  registered = provider;
};

export const getStorageProvider = (): StorageProvider => {
  if (!registered) {
    throw new Error(
      "No storage provider is registered. The app's storage middleware must call setStorageProvider.",
    );
  }

  return registered;
};
