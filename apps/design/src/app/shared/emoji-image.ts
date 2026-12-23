import { numberFormats } from "@graffiti/shared/format/format.js";
import { SERVER_CLOCK } from "@graffiti/shared/time/time.ts";

/** Checks run on the server too, with no reader's region, so sizes take the default formats. */
const numbers = numberFormats(SERVER_CLOCK.region);

/**
 * Checks on a company emoji's image, read from its bytes without decoding it: what the browser
 * made of an upload (a 128 px PNG, or a 128 px GIF and a PNG of its first frame) is what the
 * server re-checks before storing. Plain functions over bytes, for browser and worker.
 */

/** Every stored emoji is this many pixels square. */
export const EMOJI_SIZE = 128;
/** Google Chat's limit for a custom emoji, and ours. */
export const MAX_EMOJI_BYTES = 256 * 1024;
export const MAX_EMOJI_FRAMES = 300;
/** The largest original the upload dialog will read. */
export const MAX_ORIGINAL_BYTES = 10 * 1024 * 1024;
/** What the upload dialog accepts as an original. */
export const ORIGINAL_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"] as const;

export type EmojiImageType = "image/png" | "image/gif";

export type ImageInfo = {
  width: number;
  height: number;
  /** 1 for a still. */
  frames: number;
  /** How long one loop takes, in ms; 0 for a still. */
  durationMs: number;
};

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function startsWith(bytes: Uint8Array, prefix: ReadonlyArray<number>): boolean {
  return bytes.length >= prefix.length && prefix.every((byte, index) => bytes[index] === byte);
}

/** The byte at `index`; every read is bounds-checked first, so one past the end is a bug. */
function byteAt(bytes: Uint8Array, index: number): number {
  const byte = bytes[index];
  if (byte === undefined) {
    throw new Error(`Image data is truncated: no byte at ${index} of ${bytes.length}`);
  }
  return byte;
}

/** The little-endian 16-bit number at `index`. */
function wordAt(bytes: Uint8Array, index: number): number {
  return byteAt(bytes, index) | (byteAt(bytes, index + 1) << 8);
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

/**
 * A GIF's size, frame count and running time, walking its blocks; `null` when it isn't a GIF,
 * has no size, a frame is empty, or its blocks run past the end of the file. `framesInside`
 * says whether every frame lies within the image: browsers clip one that doesn't, so an
 * original may, but a stored emoji, which Graffiti encoded itself, never does.
 */
export function readGif(bytes: Uint8Array): (ImageInfo & { framesInside: boolean }) | null {
  const signature = ascii(bytes, 0, 6);
  if ((signature !== "GIF87a" && signature !== "GIF89a") || bytes.length < 13) {
    return null;
  }
  const width = wordAt(bytes, 6);
  const height = wordAt(bytes, 8);
  if (width === 0 || height === 0) {
    return null;
  }
  let at = 13;
  const flags = byteAt(bytes, 10);
  if (flags & 0x80) {
    at += 3 * (1 << ((flags & 7) + 1));
  }
  let frames = 0;
  let durationMs = 0;
  let framesInside = true;
  const skipSubBlocks = (): boolean => {
    while (at < bytes.length && bytes[at] !== 0) {
      at += byteAt(bytes, at) + 1;
    }
    at += 1;
    return at <= bytes.length;
  };
  while (at < bytes.length) {
    const block = bytes[at];
    if (block === 0x3b) {
      return frames > 0 ? { width, height, frames, durationMs, framesInside } : null;
    }
    if (block === 0x21) {
      if (bytes[at + 1] === 0xf9 && at + 5 < bytes.length) {
        durationMs += wordAt(bytes, at + 4) * 10;
      }
      at += 2;
      if (!skipSubBlocks()) {
        return null;
      }
    } else if (block === 0x2c) {
      // The image descriptor: where the frame sits, its size, and a packed byte.
      if (at + 10 > bytes.length) {
        return null;
      }
      const left = wordAt(bytes, at + 1);
      const top = wordAt(bytes, at + 3);
      const frameWidth = wordAt(bytes, at + 5);
      const frameHeight = wordAt(bytes, at + 7);
      if (frameWidth === 0 || frameHeight === 0) {
        return null;
      }
      if (left + frameWidth > width || top + frameHeight > height) {
        framesInside = false;
      }
      frames += 1;
      const packed = byteAt(bytes, at + 9);
      at += 10;
      if (packed & 0x80) {
        at += 3 * (1 << ((packed & 7) + 1));
      }
      // The LZW minimum code size, then the image data.
      at += 1;
      if (!skipSubBlocks()) {
        return null;
      }
    } else {
      return null;
    }
  }
  // No trailer: browsers draw it anyway, but we only store files that end properly.
  return null;
}

/**
 * A PNG's size, and whether it's animated (APNG, an `acTL` chunk before the image data);
 * `null` when it isn't a PNG.
 */
export function readPng(bytes: Uint8Array): (ImageInfo & { animated: boolean }) | null {
  if (!startsWith(bytes, PNG_SIGNATURE) || bytes.length < 33 || ascii(bytes, 12, 4) !== "IHDR") {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  let animated = false;
  let at = 8;
  while (at + 8 <= bytes.length) {
    const length = view.getUint32(at);
    const type = ascii(bytes, at + 4, 4);
    if (type === "acTL") {
      animated = true;
    }
    if (type === "IDAT" || type === "IEND") {
      break;
    }
    at += 12 + length;
  }
  return { width, height, frames: 1, durationMs: 0, animated };
}

export type EmojiImageCheck =
  | { ok: true; type: EmojiImageType; info: ImageInfo; animated: boolean }
  | { ok: false; error: string };

/**
 * Whether `bytes` is an emoji Graffiti will store: a 128 px square PNG (a still) or GIF (still or
 * animated), at most 256 kB and 300 frames, its bytes matching its declared type.
 */
export function checkEmojiImage(contentType: string, bytes: Uint8Array): EmojiImageCheck {
  if (bytes.byteLength > MAX_EMOJI_BYTES) {
    return {
      ok: false,
      error: `Emoji can be up to ${numbers.fileSize(MAX_EMOJI_BYTES)} once resized.`,
    };
  }
  let info: ImageInfo | null;
  if (contentType === "image/png") {
    const png = readPng(bytes);
    if (png?.animated) {
      return { ok: false, error: "Animated PNGs aren’t supported. Upload a GIF instead." };
    }
    info = png;
  } else if (contentType === "image/gif") {
    const gif = readGif(bytes);
    // Graffiti's encoder writes every frame whole, so one past the edge wasn't made by it.
    info = gif?.framesInside ? gif : null;
  } else {
    return { ok: false, error: "Emoji are stored as PNG or GIF." };
  }
  if (!info) {
    return { ok: false, error: "That file isn’t a readable image." };
  }
  if (info.width !== EMOJI_SIZE || info.height !== EMOJI_SIZE) {
    return { ok: false, error: `Emoji are stored at ${EMOJI_SIZE} × ${EMOJI_SIZE} pixels.` };
  }
  if (info.frames > MAX_EMOJI_FRAMES) {
    return { ok: false, error: `GIFs can have up to ${MAX_EMOJI_FRAMES} frames.` };
  }
  return { ok: true, type: contentType, info, animated: info.frames > 1 };
}
