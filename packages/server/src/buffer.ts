/**
 * App code builds Buffers through these. Cloudflare's types, which the app compiles with, declare the
 * `Buffer` global as `any`, so calling it there switches type checking off.
 */
export const toBuffer = (bytes: ArrayBuffer | Uint8Array): Buffer<ArrayBuffer> =>
  bytes instanceof ArrayBuffer ? Buffer.from(bytes) : Buffer.from(bytes);

export const base64ToBuffer = (base64: string): Buffer<ArrayBuffer> =>
  Buffer.from(base64, "base64");

export const toBase64 = (bytes: Uint8Array): string => toBuffer(bytes).toString("base64");

/** Text as one word that is safe in an address however often it's decoded. */
export const textToBase64Url = (text: string): string => Buffer.from(text).toString("base64url");

export const base64UrlToText = (word: string): string => Buffer.from(word, "base64url").toString();
