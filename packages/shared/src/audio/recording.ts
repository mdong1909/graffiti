/** A browser that ignores the bitrate it's asked for makes about 5 MB in five minutes. */
export const MAX_RECORDING_BYTES = 8 * 1024 * 1024;

/** Whether the bytes start as what browsers record into: WebM, MP4 or Ogg. */
export const isRecording = (bytes: Uint8Array) =>
  startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3]) ||
  startsWith(bytes.subarray(4), [0x66, 0x74, 0x79, 0x70]) ||
  startsWith(bytes, [0x4f, 0x67, 0x67, 0x53]);

const startsWith = (bytes: Uint8Array, start: ReadonlyArray<number>) =>
  start.every((byte, index) => bytes[index] === byte);
