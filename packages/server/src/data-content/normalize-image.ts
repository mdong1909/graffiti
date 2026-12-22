import {
  CONTENT_IMAGE_MAX_EDGE,
  CONTENT_IMAGE_MAX_INPUT_PIXELS,
} from "@graffiti/shared/constants/envelope-content.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type { TDataContentImageMeta } from "@graffiti/shared/types/data-content-meta.ts";
import { match } from "ts-pattern";

import type { ImagesBinding } from "../images/images.ts";
import { readImageInfo, transformImage } from "../images/images.ts";

/**
 * In UTF-16 code units to match the `fileName` limit in `ZDataContentImageMeta`,
 * which Zod also checks against `length`. The extension is added on top.
 */
export const CONTENT_IMAGE_MAX_FILE_NAME_LENGTH = 200;

const CONTENT_IMAGE_FALLBACK_FILE_NAME = "image";

type SupportedImageFormat = "png" | "jpeg" | "webp";

const SUPPORTED_IMAGE_FORMATS: Record<string, SupportedImageFormat> = {
  "image/png": "png",
  "image/jpeg": "jpeg",
  "image/webp": "webp",
};

export type NormalizeImageOptions = {
  maxEdge?: number;
  maxInputPixels?: number;
  images?: ImagesBinding;
};

export type NormalizedImage = {
  buffer: Buffer;
  width: number;
  height: number;
  mimeType: TDataContentImageMeta["mimeType"];
};

const toInvalidImageError = (action: string, error: unknown) => {
  return new AppError("INVALID_IMAGE_FILE", {
    message: `Unable to ${action}: ${error instanceof Error ? error.message : "unknown error"}`,
  });
};

/**
 * The format is verified against the decoded bytes rather than the client
 * supplied MIME type, and SVG is deliberately excluded. All metadata
 * (including EXIF and GPS) is stripped after the orientation is applied.
 */
export const normalizeImage = async (
  input: Buffer | Uint8Array,
  {
    maxEdge = CONTENT_IMAGE_MAX_EDGE,
    maxInputPixels = CONTENT_IMAGE_MAX_INPUT_PIXELS,
    images,
  }: NormalizeImageOptions = {},
): Promise<NormalizedImage> => {
  // Reading the info only parses the header, so an unsupported or malformed
  // file is rejected before any pixels are decoded.
  const info = await readImageInfo(input, images).catch((error: unknown) => {
    throw toInvalidImageError("read image", error);
  });

  const inputFormat = SUPPORTED_IMAGE_FORMATS[info.format];

  if (!inputFormat) {
    throw new AppError("INVALID_IMAGE_FILE", {
      message: `Unsupported image format: ${info.format}`,
    });
  }

  if (
    info.width === undefined ||
    info.height === undefined ||
    info.width * info.height > maxInputPixels
  ) {
    throw new AppError("INVALID_IMAGE_FILE", {
      message: "Image dimensions exceed the allowed size",
    });
  }

  // PDF can't embed WebP, so it is stored as PNG.
  const mimeType: NormalizedImage["mimeType"] = inputFormat === "jpeg" ? "image/jpeg" : "image/png";

  const output = await transformImage(input, {
    images,
    transform: {
      width: maxEdge,
      height: maxEdge,
      fit: "scale-down",
    },
    output: { format: mimeType },
  }).catch((error: unknown) => {
    throw toInvalidImageError("process image", error);
  });

  // The orientation is applied while re-encoding, which can swap the sides, so the size is read back.
  const outputInfo = await readImageInfo(output, images).catch((error: unknown) => {
    throw toInvalidImageError("read processed image", error);
  });

  if (outputInfo.width === undefined || outputInfo.height === undefined) {
    throw new AppError("INVALID_IMAGE_FILE", {
      message: "Unable to read processed image dimensions",
    });
  }

  return {
    buffer: Buffer.from(output),
    width: outputInfo.width,
    height: outputInfo.height,
    mimeType,
  };
};

export const getNormalizedImageFileName = (
  fileName: string,
  mimeType: NormalizedImage["mimeType"],
) => {
  const extension = match(mimeType)
    .with("image/png", () => "png")
    .with("image/jpeg", () => "jpg")
    .with("image/webp", () => "webp")
    .exhaustive();

  const baseName = fileName
    // A NUL byte is rejected by Postgres jsonb and would fail the metadata
    // insert. Whitespace controls are left for the collapse below.
    // oxlint-disable-next-line no-control-regex -- stripping control characters is the point
    .replaceAll(/[\u0000-\u0008\u000E-\u001F\u007F]/g, "")
    .replaceAll(/\s+/g, " ")
    .trim()
    // The extension is stripped after trimming so a name with trailing
    // whitespace ("photo.png ") does not end up as "photo.png.png".
    .replace(/\.(png|jpe?g|webp)$/i, "")
    .trim();

  const truncatedBaseName = truncateWithoutSplittingSurrogates(
    baseName,
    CONTENT_IMAGE_MAX_FILE_NAME_LENGTH,
  );

  const finalBaseName =
    truncatedBaseName === "" ? CONTENT_IMAGE_FALLBACK_FILE_NAME : truncatedBaseName;

  return `${finalBaseName}.${extension}`;
};

/**
 * A naive slice can split a surrogate pair and leave a lone surrogate, which
 * Postgres jsonb rejects.
 */
const truncateWithoutSplittingSurrogates = (value: string, maxLength: number) => {
  if (value.length <= maxLength) {
    return value;
  }

  const lastCodeUnit = value.charCodeAt(maxLength - 1);

  const isHighSurrogate = lastCodeUnit >= 0xd8_00 && lastCodeUnit <= 0xdb_ff;

  return value.slice(0, isHighSurrogate ? maxLength - 1 : maxLength);
};
