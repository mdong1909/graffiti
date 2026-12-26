import type { PDF, PdfDict, PdfObject, PdfRef, PdfStream } from "@libpdf/core";

import { readJpeg } from "./read-jpeg";

/** A smaller one costs next to nothing to keep. */
const MIN_FILE_BYTES = 1_000_000;

const MIN_PICTURE_BYTES = 50_000;

/** Sharp in print, for a picture as large as its page. A smaller one keeps more. */
const DOTS_PER_INCH = 200;

const JPEG_QUALITY = 0.8;

/** Drawing a picture again loses a little of it, so it has to save this much. */
const MAX_PICTURE_RATIO = 0.7;

const MAX_FILE_RATIO = 0.9;

/** Safari draws nothing on a larger canvas, without an error. */
const MAX_CANVAS_PIXELS = 16_777_216;

/** The pictures not reached by then stay as they are. */
const TIME_LIMIT_MS = 60_000;

type CompressOptions = {
  signal?: AbortSignal;
  timeLimitMs?: number;
};

/**
 * The PDF with its large pictures drawn again as smaller JPEGs, and its text and lines as they were. Gives the same file
 * back when it is signed, locked, damaged, can't be read or wouldn't get much smaller.
 */
export const compressPdf = async (
  file: File,
  { signal, timeLimitMs = TIME_LIMIT_MS }: CompressOptions = {},
): Promise<File> => {
  if (file.size < MIN_FILE_BYTES || (await file.slice(0, 5).text()) !== "%PDF-") {
    return file;
  }

  try {
    const bytes = await compressBytes(new Uint8Array(await file.arrayBuffer()), {
      signal,
      stopAt: performance.now() + timeLimitMs,
    });

    return bytes ? new File([new Uint8Array(bytes)], file.name, { type: file.type }) : file;
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }

    return file;
  }
};

const compressBytes = async (
  bytes: Uint8Array,
  { signal, stopAt }: { signal: AbortSignal | undefined; stopAt: number },
) => {
  const canvas = new OffscreenCanvas(1, 1);

  if (!isDrawnTrue(canvas)) {
    return null;
  }

  // Loaded here because only a large upload needs it.
  const libpdf = await import("@libpdf/core");
  const pdf = await libpdf.PDF.load(bytes);

  // Any change to a signed PDF breaks its signature.
  if (pdf.isEncrypted || pdf.recoveredViaBruteForce || isSigned(pdf)) {
    return null;
  }

  let isSmaller = false;

  for (const [picture, page] of findPictures(pdf)) {
    signal?.throwIfAborted();

    if (performance.now() > stopAt) {
      break;
    }

    const jpeg = await shrinkPicture(picture, { page, pdf, canvas }).catch(() => null);

    if (!jpeg) {
      continue;
    }

    picture.setData(jpeg.bytes);
    picture.set("Filter", libpdf.PdfName.of("DCTDecode"));
    picture.set("Width", libpdf.PdfNumber.of(jpeg.width));
    picture.set("Height", libpdf.PdfNumber.of(jpeg.height));
    picture.set("BitsPerComponent", libpdf.PdfNumber.of(8));

    // A browser only makes color JPEGs.
    if (jpeg.wasGray) {
      picture.set("ColorSpace", libpdf.PdfName.of("DeviceRGB"));
    }

    isSmaller = true;
  }

  signal?.throwIfAborted();

  if (!isSmaller) {
    return null;
  }

  const saved = await pdf.save();

  if (saved.length > bytes.length * MAX_FILE_RATIO) {
    return null;
  }

  // The original isn't kept, so what replaces it has to open.
  const reopened = await libpdf.PDF.load(saved);

  return !reopened.recoveredViaBruteForce && reopened.getPageCount() === pdf.getPageCount()
    ? saved
    : null;
};

type Size = {
  width: number;
  height: number;
};

/** The pictures drawn on the pages, each with the largest page it is on, in points. */
const findPictures = (pdf: PDF) => {
  const pictures = new Map<PdfStream, Size>();
  const resolve = (ref: PdfRef) => pdf.getObject(ref);

  for (const page of pdf.getPages()) {
    const box = page.getMediaBox();
    const unit = page.dict.getNumber("UserUnit", resolve)?.value ?? 1;
    const size = { width: box.width * unit, height: box.height * unit };
    const seen = new Set<PdfObject>();
    const left: Array<PdfDict | undefined> = [page.getResources()];

    while (left.length > 0) {
      const resources = left.pop();

      if (!resources || seen.has(resources)) {
        continue;
      }

      seen.add(resources);

      for (const [, value] of resources.getDict("XObject", resolve) ?? []) {
        const drawn = value.type === "ref" ? resolve(value) : value;

        if (!isStream(drawn)) {
          continue;
        }

        // What a form draws has resources of its own.
        if (drawn.getName("Subtype", resolve)?.value === "Form") {
          left.push(drawn.getDict("Resources", resolve));
          continue;
        }

        const other = pictures.get(drawn);

        if (!other || other.width * other.height < size.width * size.height) {
          pictures.set(drawn, size);
        }
      }
    }
  }

  return pictures;
};

// `type` doesn't tell TypeScript, because a dictionary's can be "stream" too.
const isStream = (value: PdfObject | null): value is PdfStream => value?.type === "stream";

type ShrinkOptions = {
  page: Size;
  pdf: PDF;
  canvas: OffscreenCanvas;
};

/** The picture as a JPEG no sharper than its page needs, or null when it should stay as it is. */
const shrinkPicture = async (picture: PdfStream, { page, pdf, canvas }: ShrinkOptions) => {
  const components = picture.data.length < MIN_PICTURE_BYTES ? null : countColors(picture, pdf);

  if (!components) {
    return null;
  }

  const bitmap = await decodePicture(picture, components, pdf);

  if (!bitmap) {
    return null;
  }

  try {
    const scale = Math.min(1, getScale(bitmap, page));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    if (width * height > MAX_CANVAS_PIXELS) {
      return null;
    }

    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");

    if (!context) {
      return null;
    }

    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, width, height);

    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: JPEG_QUALITY });

    if (blob.type !== "image/jpeg" || blob.size > picture.data.length * MAX_PICTURE_RATIO) {
      return null;
    }

    return {
      bytes: new Uint8Array(await blob.arrayBuffer()),
      width,
      height,
      wasGray: components === 1,
    };
  } finally {
    bitmap.close();
  }
};

/** Fits it in the page whichever way it is turned, because the page may turn it. */
const getScale = (picture: Size, page: Size) => {
  const dots = DOTS_PER_INCH / 72;
  const fit = (width: number, height: number) =>
    Math.min((width * dots) / picture.width, (height * dots) / picture.height);

  return Math.max(fit(page.width, page.height), fit(page.height, page.width));
};

/** 1 for a gray picture, 3 for a color one, and null for one a browser would draw differently from a PDF viewer. */
const countColors = (picture: PdfStream, pdf: PDF) => {
  const resolve = (ref: PdfRef) => pdf.getObject(ref);

  if (
    picture.getName("Subtype", resolve)?.value !== "Image" ||
    picture.getNumber("BitsPerComponent", resolve)?.value !== 8 ||
    picture.getBool("ImageMask", resolve)?.value ||
    picture.has("Decode") ||
    picture.has("F") ||
    // A color to leave out, which a JPEG would blur.
    picture.getArray("Mask", resolve) ||
    // Colors already mixed with a background.
    picture.getDict("SMask", resolve)?.has("Matte")
  ) {
    return null;
  }

  const space = picture.get("ColorSpace", resolve);

  if (space?.type === "name") {
    return { DeviceGray: 1, DeviceRGB: 3 }[space.value] ?? null;
  }

  if (space?.type !== "array") {
    return null;
  }

  const kind = space.at(0, resolve);

  if (kind?.type !== "name") {
    return null;
  }

  if (kind.value !== "ICCBased") {
    return { DeviceGray: 1, DeviceRGB: 3, CalRGB: 3 }[kind.value] ?? null;
  }

  const profile = space.at(1, resolve);

  // A gray one with a profile would lose it, because a browser only makes color JPEGs.
  return profile?.type === "stream" && profile.getNumber("N", resolve)?.value === 3 ? 3 : null;
};

const decodePicture = async (picture: PdfStream, components: number, pdf: PDF) => {
  const filters = readFilters(picture, pdf);

  if (filters.at(-1) === "DCTDecode") {
    const jpeg = picture.has("DecodeParms") ? null : readJpeg(picture.getDecodedData());

    return jpeg?.components === components
      ? await createImageBitmap(new Blob([jpeg.bytes], { type: "image/jpeg" }), {
          colorSpaceConversion: "none",
        })
      : null;
  }

  if (!filters.every((filter) => LOSSLESS_FILTERS.has(filter))) {
    return null;
  }

  const width = picture.getNumber("Width", (ref) => pdf.getObject(ref))?.value ?? 0;
  const height = picture.getNumber("Height", (ref) => pdf.getObject(ref))?.value ?? 0;
  const data = picture.getDecodedData();

  // Cut short, so a viewer would draw what there is.
  if (width * height === 0 || data.length < width * height * components) {
    return null;
  }

  return await createImageBitmap(toImageData(data, { width, height, components }), {
    colorSpaceConversion: "none",
  });
};

const LOSSLESS_FILTERS = new Set([
  "FlateDecode",
  "LZWDecode",
  "RunLengthDecode",
  "ASCII85Decode",
  "ASCIIHexDecode",
]);

const readFilters = (picture: PdfStream, pdf: PDF) => {
  const resolve = (ref: PdfRef) => pdf.getObject(ref);
  const filter = picture.get("Filter", resolve);

  if (!filter) {
    return [];
  }

  const filters = filter.type === "array" ? [...filter] : [filter];

  return filters.map((entry) => {
    const name = entry?.type === "ref" ? resolve(entry) : entry;

    return name?.type === "name" ? name.value : "";
  });
};

const toImageData = (
  data: Uint8Array,
  { width, height, components }: Size & { components: number },
) => {
  const image = new ImageData(width, height);
  const pixels = image.data;

  for (let from = 0, to = 0; to < pixels.length; from += components, to += 4) {
    pixels[to] = data[from];
    pixels[to + 1] = data[components === 1 ? from : from + 1];
    pixels[to + 2] = data[components === 1 ? from : from + 2];
    pixels[to + 3] = 255;
  }

  return image;
};

/** False in a browser that gives false pixels, as Firefox and Brave can to stop sites recognizing people. */
const isDrawnTrue = (canvas: OffscreenCanvas) => {
  canvas.width = 16;
  canvas.height = 16;

  const context = canvas.getContext("2d");

  if (!context) {
    return false;
  }

  context.fillStyle = "rgb(40 120 200)";
  context.fillRect(0, 0, 16, 16);

  const { data } = context.getImageData(0, 0, 16, 16);

  return data.every((value, index) => value === [40, 120, 200, 255][index % 4]);
};

/** Looks at everything in it, because a signature can be in a form's field or stand for the whole document. */
const isSigned = (pdf: PDF) => {
  const seen = new Set<PdfObject>();
  const left: Array<PdfObject | null> = [pdf.getCatalog()];

  while (left.length > 0) {
    const next = left.pop();
    const value = next?.type === "ref" ? pdf.getObject(next) : next;

    if (!value || seen.has(value)) {
      continue;
    }

    if (value.type === "array") {
      seen.add(value);
      left.push(...value);
    }

    if (value.type === "dict" || value.type === "stream") {
      // The bytes a signature covers.
      if (value.has("ByteRange")) {
        return true;
      }

      seen.add(value);

      for (const [, entry] of value) {
        left.push(entry);
      }
    }
  }

  return false;
};
