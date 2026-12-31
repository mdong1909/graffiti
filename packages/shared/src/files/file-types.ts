import { megabytesToBytes } from "../unit-convertions.ts";

export const PDF_TYPE = "application/pdf";

/** The photos that are kept, with the extension each is downloaded with. HEIC isn't one: it is stored as a JPEG. */
const PHOTO_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type PhotoType = keyof typeof PHOTO_EXTENSIONS;

export type UploadType = typeof PDF_TYPE | PhotoType | "image/heic";

/** For a file input. The extensions are there because some browsers don't know the type of an iPhone's photo. */
export const UPLOAD_ACCEPT = [
  PDF_TYPE,
  ...Object.keys(PHOTO_EXTENSIONS),
  "image/heic",
  "image/heif",
  ".heic",
  ".heif",
].join(",");

/** For a drag, which is judged by its type alone. */
export const DROP_ACCEPT = UPLOAD_ACCEPT.split(",")
  .filter((type) => !type.startsWith("."))
  .join(",");

/** The most the image service reads. */
export const MAX_PHOTO_BYTES = megabytesToBytes(20);

export const isPhotoType = (type: string): type is PhotoType =>
  Object.hasOwn(PHOTO_EXTENSIONS, type);

export const getExtension = (type: string) => (isPhotoType(type) ? PHOTO_EXTENSIONS[type] : "pdf");

/** `lease.pdf` and `IMG_0412.HEIC` without their endings. */
export const removeFileExtension = (name: string) =>
  name.replace(/\.(pdf|jpe?g|png|webp|hei[cf])$/i, "");

export const UNSUPPORTED_UPLOAD = "Only PDFs and photos can be uploaded";

/** Enough of a file's first bytes for `readUploadType`. */
export const UPLOAD_TYPE_BYTES = 256;

/** What a file is, from its first bytes and never its name, or null when it can't be uploaded. */
export const readUploadType = (bytes: Uint8Array): UploadType | null => {
  const read = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));

  if (read(0, 5) === "%PDF-") {
    return PDF_TYPE;
  }

  if (read(0, 3) === "\u00FF\u00D8\u00FF") {
    return "image/jpeg";
  }

  if (read(0, 8) === "\u0089PNG\r\n\u001A\n") {
    return "image/png";
  }

  if (read(0, 4) === "RIFF" && read(8, 12) === "WEBP") {
    return "image/webp";
  }

  if (read(4, 8) === "ftyp" && isHeic(read(8, Math.min(readSize(bytes), UPLOAD_TYPE_BYTES)))) {
    return "image/heic";
  }

  return null;
};

const readSize = (bytes: Uint8Array) =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0);

/** The box names every format the file can be read as, four letters each. Videos and AVIF start with the same box. */
const isHeic = (brands: string) =>
  (brands.match(/[\s\S]{4}/g) ?? []).some((brand) => HEIC_BRANDS.has(brand));

const HEIC_BRANDS = new Set(["heic", "heix", "heim", "heis"]);
