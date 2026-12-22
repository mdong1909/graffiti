type UploadFileInput = {
  name: string;
  type: string;
  body: ArrayBuffer | Uint8Array;
};

type UploadFileResult = {
  key: string;
};

/**
 * Where files live. The app registers the R2 implementation at startup, because packages must not
 * import `void/storage`.
 */
export type StorageProvider = {
  /**
   * Stores the bytes under a key the provider chooses.
   */
  uploadFile: (input: UploadFileInput) => Promise<UploadFileResult>;

  /**
   * Returns `null` when no object has that key.
   */
  getFile: (key: string) => Promise<Uint8Array | null>;

  deleteFile: (key: string) => Promise<void>;
};
