import { CONTENT_IMAGE_MAX_EDGE } from "@graffiti/shared/constants/envelope-content.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { describe, expect, it } from "vite-plus/test";

import type {
  ImagesBinding,
  ImagesInfo,
  ImagesOutputOptions,
  ImagesTransform,
} from "../images/images.ts";
import {
  CONTENT_IMAGE_MAX_FILE_NAME_LENGTH,
  getNormalizedImageFileName,
  normalizeImage,
} from "./normalize-image.ts";

type FakeImagesOptions = {
  inputInfo: ImagesInfo | Error;
  outputInfo?: ImagesInfo;
};

// Stands in for the Images binding: the first `info()` describes the upload and the next one the
// re-encoded result, so a test decides what the engine "saw" and checks what it was asked to do.
const createFakeImages = ({ inputInfo, outputInfo }: FakeImagesOptions) => {
  const infoQueue: Array<ImagesInfo | Error> = [inputInfo, ...(outputInfo ? [outputInfo] : [])];
  const calls: Array<{ transform?: ImagesTransform; output?: ImagesOutputOptions }> = [];

  const images: ImagesBinding = {
    info: async () => {
      const next = infoQueue.shift();

      if (next instanceof Error) {
        throw next;
      }

      if (!next) {
        throw new Error("unexpected info() call");
      }

      return next;
    },
    input: () => {
      const call: (typeof calls)[number] = {};

      calls.push(call);

      const transformer = {
        transform: (transform: ImagesTransform) => {
          call.transform = transform;

          return transformer;
        },
        output: async (output: ImagesOutputOptions) => {
          call.output = output;

          return { image: () => new Blob([new Uint8Array([1, 2, 3])]).stream() };
        },
      };

      return transformer;
    },
  };

  return { images, calls };
};

const INPUT = new Uint8Array([9, 9, 9]);

describe("normalizeImage", () => {
  it("re-encodes a png within the limits as png and reports the size of the result", async () => {
    const { images, calls } = createFakeImages({
      inputInfo: { format: "image/png", width: 30, height: 20 },
      outputInfo: { format: "image/png", width: 30, height: 20 },
    });

    const result = await normalizeImage(INPUT, { images });

    expect(result).toMatchObject({ width: 30, height: 20, mimeType: "image/png" });
    expect([...result.buffer]).toEqual([1, 2, 3]);
    expect(calls).toEqual([
      {
        transform: {
          width: CONTENT_IMAGE_MAX_EDGE,
          height: CONTENT_IMAGE_MAX_EDGE,
          fit: "scale-down",
        },
        output: { format: "image/png" },
      },
    ]);
  });

  it("keeps jpeg images as jpeg", async () => {
    const { images } = createFakeImages({
      inputInfo: { format: "image/jpeg", width: 30, height: 20 },
      outputInfo: { format: "image/jpeg", width: 30, height: 20 },
    });

    const result = await normalizeImage(INPUT, { images });

    expect(result.mimeType).toBe("image/jpeg");
  });

  it("stores webp as png because PDF cannot embed it", async () => {
    const { images, calls } = createFakeImages({
      inputInfo: { format: "image/webp", width: 30, height: 20 },
      outputInfo: { format: "image/png", width: 30, height: 20 },
    });

    const result = await normalizeImage(INPUT, { images });

    expect(result.mimeType).toBe("image/png");
    expect(calls[0].output).toEqual({ format: "image/png" });
  });

  it("reads the size back from the re-encoded image, which can differ after the EXIF rotation", async () => {
    const { images } = createFakeImages({
      inputInfo: { format: "image/jpeg", width: 30, height: 20 },
      outputInfo: { format: "image/jpeg", width: 20, height: 30 },
    });

    const result = await normalizeImage(INPUT, { images });

    expect(result).toMatchObject({ width: 20, height: 30 });
  });

  it("rejects image formats outside the allowlist", async () => {
    const { images, calls } = createFakeImages({
      inputInfo: { format: "image/gif", width: 10, height: 10 },
    });

    await expect(normalizeImage(INPUT, { images })).rejects.toMatchObject({
      code: "INVALID_IMAGE_FILE",
    });
    expect(calls).toEqual([]);
  });

  it("rejects svg images, which carry no pixel size", async () => {
    const { images, calls } = createFakeImages({ inputInfo: { format: "image/svg+xml" } });

    await expect(normalizeImage(INPUT, { images })).rejects.toMatchObject({
      code: "INVALID_IMAGE_FILE",
    });
    expect(calls).toEqual([]);
  });

  it("rejects bytes which are not an image", async () => {
    const { images } = createFakeImages({
      inputInfo: new Error("Cloudflare Images error 9412: not an image"),
    });

    const error = await normalizeImage(INPUT, { images }).catch((error_: unknown) => error_);

    expect(error).toBeInstanceOf(AppError);
    expect(AppError.parseError(error).code).toBe("INVALID_IMAGE_FILE");
  });

  it("rejects images exceeding the input pixel limit before decoding them", async () => {
    const { images, calls } = createFakeImages({
      inputInfo: { format: "image/png", width: 100, height: 100 },
    });

    await expect(normalizeImage(INPUT, { images, maxInputPixels: 50 * 50 })).rejects.toMatchObject({
      code: "INVALID_IMAGE_FILE",
    });
    expect(calls).toEqual([]);
  });
});

describe("getNormalizedImageFileName", () => {
  it("replaces the extension with the one matching the normalized format", () => {
    expect(getNormalizedImageFileName("photo.JPEG", "image/jpeg")).toBe("photo.jpg");
    expect(getNormalizedImageFileName("logo.png", "image/webp")).toBe("logo.webp");
  });

  it("only strips a trailing image extension", () => {
    expect(getNormalizedImageFileName("my.png.backup", "image/png")).toBe("my.png.backup.png");
  });

  it("truncates long names, which are echoed back as a response header", () => {
    const normalized = getNormalizedImageFileName(`${"a".repeat(5000)}.png`, "image/png");

    expect(normalized.length).toBeLessThanOrEqual(
      CONTENT_IMAGE_MAX_FILE_NAME_LENGTH + ".png".length,
    );
    expect(normalized.endsWith(".png")).toBe(true);
  });

  it("does not leave a lone surrogate when truncating", () => {
    // An odd number of leading code units puts the cut in the middle of an
    // emoji, which must be dropped whole rather than split.
    const normalized = getNormalizedImageFileName(`a${"😀".repeat(5000)}.png`, "image/png");

    expect(normalized.isWellFormed()).toBe(true);
    expect(normalized.length).toBeLessThanOrEqual(
      CONTENT_IMAGE_MAX_FILE_NAME_LENGTH + ".png".length,
    );
  });

  it("strips characters which cannot appear in a header", () => {
    expect(getNormalizedImageFileName("a\r\nb\tc.png", "image/png")).toBe("a b c.png");
  });

  it("falls back to a default name when nothing usable is left", () => {
    expect(getNormalizedImageFileName(".png", "image/png")).toBe("image.png");
    expect(getNormalizedImageFileName("   ", "image/jpeg")).toBe("image.jpg");
    expect(getNormalizedImageFileName("\u0000\u0001", "image/webp")).toBe("image.webp");
    expect(getNormalizedImageFileName("", "image/png")).toBe("image.png");
  });
});
