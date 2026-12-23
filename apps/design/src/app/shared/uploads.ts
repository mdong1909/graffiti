/**
 * Images people put in documents: pasted, dropped, or chosen in the editor, stored in R2 and
 * served from Graffiti's own origin (`routes/api/uploads/`). The browser checks a file with these
 * rules before sending it and the server checks the bytes again.
 */

/** The types Graffiti stores, each with the extension its file is served under. No SVG: it can carry script. */
export const UPLOAD_TYPES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
} as const;

export type UploadType = keyof typeof UPLOAD_TYPES;

export function isUploadType(type: string): type is UploadType {
  return Object.hasOwn(UPLOAD_TYPES, type);
}

/** The largest image Graffiti stores. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** How many images one person may store a UTC day. */
export const UPLOADS_PER_DAY = 200;

/** Where images are uploaded to and served from. */
export const UPLOADS_PATH = "/api/uploads";

/** The type the bytes really are, from their first bytes, or null for anything Graffiti doesn't store. */
export function sniffUploadType(bytes: Uint8Array): UploadType | null {
  const starts = (signature: ReadonlyArray<number>, offset = 0) =>
    signature.every((byte, index) => bytes[offset + index] === byte);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  if (starts([0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }
  if (starts([0x47, 0x49, 0x46, 0x38]) && (bytes[4] === 0x37 || bytes[4] === 0x39)) {
    return "image/gif";
  }
  // RIFF, four bytes of length, then WEBP.
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) {
    return "image/webp";
  }
  return null;
}

/** Why a file can't be uploaded, from what the browser says it is, or null when it can. */
export function uploadProblem({ type, size }: { type: string; size: number }): string | null {
  if (!isUploadType(type)) {
    return "Only PNG, JPEG, GIF, and WebP images can be added.";
  }
  if (size > MAX_UPLOAD_BYTES) {
    return `Images can be up to ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`;
  }
  return null;
}

/** A stored image's file name: the SHA-256 of its bytes and its type's extension. */
export function uploadFileName(hash: string, type: UploadType): string {
  return `${hash}.${UPLOAD_TYPES[type]}`;
}

/** A file name `uploadFileName` could have written, with its type, or null for any other. */
export function parseUploadFileName(name: string): { name: string; type: UploadType } | null {
  const match = /^[0-9a-f]{64}\.(png|jpg|gif|webp)$/.exec(name);
  const extension = match?.[1];
  const type = Object.keys(UPLOAD_TYPES).find(
    (candidate) => isUploadType(candidate) && UPLOAD_TYPES[candidate] === extension,
  );
  return type && isUploadType(type) ? { name, type } : null;
}

/** Whether `src` is the address of an image Graffiti stored. */
export function isUploadSrc(src: string): boolean {
  const prefix = `${UPLOADS_PATH}/`;
  return src.startsWith(prefix) && parseUploadFileName(src.slice(prefix.length)) !== null;
}
