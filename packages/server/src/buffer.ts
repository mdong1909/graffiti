/**
 * App code builds Buffers through these. Cloudflare's types, which the app compiles with, declare the
 * `Buffer` global as `any`, so calling it there switches type checking off.
 */
export const toBuffer = (bytes: ArrayBuffer | Uint8Array): Buffer<ArrayBuffer> =>
  bytes instanceof ArrayBuffer ? Buffer.from(bytes) : Buffer.from(bytes);

export const base64ToBuffer = (base64: string): Buffer<ArrayBuffer> =>
  Buffer.from(base64, "base64");
