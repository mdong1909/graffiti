import { MAX_FEEDBACK_FILE_BYTES } from "./feedback.ts";

/**
 * Which files feedback takes: images, video, PDFs, and plain text, up to 25 MB each. The browser
 * checks a file's name and type before sending it (`feedbackFileProblem`); the server reads its
 * first bytes (`SNIFFED_BYTES`) and keeps the type they show, never the one the browser claimed
 * (`sniffFeedbackFile`). Files people commonly attach but shouldn't are refused by name with the
 * reason, before anything is sent.
 */

/** A type feedback stores, with the extension its file is stored under. */
export const FEEDBACK_FILE_TYPES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "application/pdf": "pdf",
  "text/plain": "txt",
  "application/json": "json",
  "text/csv": "csv",
} as const;

export type FeedbackFileType = keyof typeof FEEDBACK_FILE_TYPES;
export type FeedbackFileExtension = (typeof FEEDBACK_FILE_TYPES)[FeedbackFileType];

export function isFeedbackFileType(type: string): type is FeedbackFileType {
  return Object.hasOwn(FEEDBACK_FILE_TYPES, type);
}

/** A stored type's extension; `bin` for one feedback no longer takes. */
export function extensionForType(type: string): string {
  return isFeedbackFileType(type) ? FEEDBACK_FILE_TYPES[type] : "bin";
}

/** Shown in the browser in place: images and video. Everything else downloads. */
export function isInlineFileType(type: string): boolean {
  return type.startsWith("image/") || type.startsWith("video/");
}

const HAR_REASON = "HAR files hold your session cookies, so they can’t be attached.";

/** Files refused by name, each with the reason the composer gives. */
const REFUSED: ReadonlyArray<{ extensions: ReadonlyArray<string>; reason: string }> = [
  { extensions: ["har"], reason: HAR_REASON },
  { extensions: ["svg", "svgz"], reason: "SVG images can carry scripts. Attach a PNG instead." },
  {
    extensions: ["html", "htm", "xhtml", "mht", "mhtml"],
    reason: "Web pages can carry scripts. Attach a screenshot or a PDF instead.",
  },
  {
    extensions: ["zip", "tar", "gz", "tgz", "bz2", "xz", "7z", "rar", "zst"],
    reason: "Archives can’t be checked. Attach the files in them instead.",
  },
];

const ACCEPTED_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "mp4",
  "webm",
  "mov",
  "pdf",
  "txt",
  "log",
  "json",
  "csv",
]);

/** For the file picker's `accept`. */
export const FEEDBACK_FILE_ACCEPT = [...ACCEPTED_EXTENSIONS].map((ext) => `.${ext}`).join(",");

export const UNSUPPORTED_FILE =
  "Only images, videos (MP4, WebM, MOV), PDFs, and text files (TXT, LOG, JSON, CSV) can be attached.";

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

/** Why a file can't be attached, from its name and size, or null when it can. */
export function feedbackFileProblem({ name, size }: { name: string; size: number }): string | null {
  const extension = extensionOf(name);
  const refused = REFUSED.find(({ extensions }) => extensions.includes(extension));
  if (refused) {
    return refused.reason;
  }
  if (!ACCEPTED_EXTENSIONS.has(extension)) {
    return UNSUPPORTED_FILE;
  }
  if (size > MAX_FEEDBACK_FILE_BYTES) {
    return `Files can be up to ${MAX_FEEDBACK_FILE_BYTES / 1024 / 1024} MB.`;
  }
  return null;
}

export type SniffedFile =
  | { ok: true; type: FeedbackFileType; extension: FeedbackFileExtension }
  | { ok: false; problem: string };

/** How much of a file its type is read from, so the rest can stream past without being held. */
export const SNIFFED_BYTES = 64 * 1024;

const found = (type: FeedbackFileType): SniffedFile => ({
  ok: true,
  type,
  extension: FEEDBACK_FILE_TYPES[type],
});

/**
 * The type a file's first `SNIFFED_BYTES` show, given the name it was sent with. Binary types are
 * told by their signatures, whatever the name says. A file with none is text only when its name says
 * so, those bytes decode as UTF-8 with no NUL among them, and it doesn't open like a web page, an
 * SVG, or a HAR.
 */
export function sniffFeedbackFile(bytes: Uint8Array, name: string): SniffedFile {
  const byName = feedbackFileProblem({ name, size: bytes.byteLength });
  if (byName) {
    return { ok: false, problem: byName };
  }
  const starts = (signature: ReadonlyArray<number>, offset = 0) =>
    signature.every((byte, index) => bytes[offset + index] === byte);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return found("image/png");
  }
  if (starts([0xff, 0xd8, 0xff])) {
    return found("image/jpeg");
  }
  if (starts([0x47, 0x49, 0x46, 0x38]) && (bytes[4] === 0x37 || bytes[4] === 0x39)) {
    return found("image/gif");
  }
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) {
    return found("image/webp");
  }
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return found("application/pdf");
  }
  if (starts([0x1a, 0x45, 0xdf, 0xa3])) {
    return found("video/webm");
  }
  // ISO media: a box size, then `ftyp` and a brand. QuickTime's brand is `qt  `.
  if (starts([0x66, 0x74, 0x79, 0x70], 4)) {
    return found(starts([0x71, 0x74, 0x20, 0x20], 8) ? "video/quicktime" : "video/mp4");
  }
  const extension = extensionOf(name);
  if (!["txt", "log", "json", "csv"].includes(extension)) {
    return { ok: false, problem: "That file isn’t what its name says. " + UNSUPPORTED_FILE };
  }
  if (bytes.includes(0)) {
    return { ok: false, problem: "That doesn’t look like a text file." };
  }
  let text: string;
  try {
    // Streaming, so a character cut in two at the end of what's read isn't an error.
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, SNIFFED_BYTES), {
      stream: true,
    });
  } catch {
    return { ok: false, problem: "That doesn’t look like a text file." };
  }
  const head = text.trimStart().slice(0, 2048).toLowerCase();
  if (/^<(!doctype html|html|head|body|script|svg|\?xml)/.test(head) || head.includes("<svg")) {
    return {
      ok: false,
      problem: "Web pages and SVG images can carry scripts, so they can’t be attached.",
    };
  }
  if (/"log"\s*:\s*\{/.test(head) && head.includes('"entries"')) {
    return { ok: false, problem: HAR_REASON };
  }
  return found(
    extension === "json" ? "application/json" : extension === "csv" ? "text/csv" : "text/plain",
  );
}
