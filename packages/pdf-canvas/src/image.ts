import { unsupported } from "./errors";

export type PdfImage = {
  readonly bytes: Uint8Array;
  readonly format: "png" | "jpeg";
  readonly width: number;
  readonly height: number;
  readonly naturalWidth: number;
  readonly naturalHeight: number;
  readonly complete: true;
  toString: () => string;
};

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const isPng = (bytes: Uint8Array) => PNG_SIGNATURE.every((value, index) => bytes[index] === value);

const isJpeg = (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8;

const readPngSize = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  return { width: view.getUint32(16), height: view.getUint32(20) };
};

const readJpegSize = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;

  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    const marker = bytes[offset + 1];
    const isStartOfFrame =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;

    if (isStartOfFrame) {
      return { width: view.getUint16(offset + 7), height: view.getUint16(offset + 5) };
    }

    offset += 2 + view.getUint16(offset + 2);
  }

  return unsupported("a JPEG without a frame header");
};

const decodeSource = (source: Uint8Array | string): Uint8Array => {
  if (typeof source !== "string") {
    return source;
  }

  const dataUrlMatch = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(source);

  if (!dataUrlMatch) {
    return Uint8Array.from(Buffer.from(source, "base64"));
  }

  const [, , base64Flag, payload] = dataUrlMatch;

  if (!base64Flag) {
    return Uint8Array.from(Buffer.from(decodeURIComponent(payload)));
  }

  return Uint8Array.from(Buffer.from(payload, "base64"));
};

/**
 * Content images are PNG or JPEG only: PDF can't embed anything else, and uploads are normalized
 * to PNG (see normalizeImage).
 */
export const createPdfImage = (source: Uint8Array | string): PdfImage => {
  const bytes = decodeSource(source);

  if (isPng(bytes)) {
    const size = readPngSize(bytes);

    return {
      bytes,
      format: "png",
      ...size,
      naturalWidth: size.width,
      naturalHeight: size.height,
      complete: true,
      toString: () => "[object HTMLImageElement]",
    };
  }

  if (isJpeg(bytes)) {
    const size = readJpegSize(bytes);

    return {
      bytes,
      format: "jpeg",
      ...size,
      naturalWidth: size.width,
      naturalHeight: size.height,
      complete: true,
      toString: () => "[object HTMLImageElement]",
    };
  }

  return unsupported("image formats other than PNG and JPEG");
};
