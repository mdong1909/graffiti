/**
 * Narrow bytes to an `ArrayBuffer`-backed view, which `Blob`, Hono's `c.body` and Prisma `Bytes` fields require.
 *
 * Shares the memory when it can, so PDFs are not copied; only `SharedArrayBuffer`-backed bytes are copied.
 */
export const toArrayBufferBytes = (bytes: ArrayBuffer | Uint8Array) => {
  if (bytes instanceof ArrayBuffer) {
    return new Uint8Array(bytes);
  }

  if (bytes.buffer instanceof ArrayBuffer) {
    return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  return new Uint8Array(bytes);
};

/**
 * Copy bytes into a standalone `ArrayBuffer` that holds exactly these bytes.
 *
 * Never use `bytes.buffer` for this: a Node `Buffer` is often a slice of a larger shared pool.
 */
export const toArrayBuffer = (bytes: Uint8Array) => new Uint8Array(bytes).buffer;
