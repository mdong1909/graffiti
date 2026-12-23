import { FILE_FORMAT_ICONS } from "./fileFormatIcons.ts";
import type { FileFormatToken } from "./fileFormatIcons.ts";
import { PIERRE_FILE_ICONS } from "./pierreFileIcons.ts";
import type { FileIconDrawing, PierreFileIconToken } from "./pierreFileIcons.ts";

/** An icon's token: one of Pierre's, or a format Graffiti adds. */
export type FileIconToken = PierreFileIconToken | FileFormatToken;

/** Every file icon, by token: Graffiti's formats, then Pierre's. */
export const FILE_ICONS: Readonly<Record<FileIconToken, FileIconDrawing>> = {
  ...FILE_FORMAT_ICONS,
  ...PIERRE_FILE_ICONS,
};

/**
 * The icon for a file by its extension, and `default` when none matches, as for code. Takes a name
 * or a path, in any case.
 */
export function pierreFileIconToken(fileName: string): FileIconToken {
  const extension = /\.([^./]+)$/.exec(fileName)?.[1];
  return FILE_EXTENSION_TOKENS.get(extension?.toLowerCase() ?? "") ?? "default";
}

/** Extensions, lowercased and without their dot, and their icon. */
const FILE_EXTENSION_TOKENS: ReadonlyMap<string, FileIconToken> = new Map<string, FileIconToken>([
  ["pdf", "pdf"],
  ["doc", "docx"],
  ["docm", "docx"],
  ["docx", "docx"],
  ["dot", "docx"],
  ["dotx", "docx"],
  ["xls", "xlsx"],
  ["xlsb", "xlsx"],
  ["xlsm", "xlsx"],
  ["xlsx", "xlsx"],
  ["xltx", "xlsx"],
  ["pot", "pptx"],
  ["potx", "pptx"],
  ["pps", "pptx"],
  ["ppsx", "pptx"],
  ["ppt", "pptx"],
  ["pptm", "pptx"],
  ["pptx", "pptx"],
  ["csv", "csv"],
  ["ods", "table"],
  ["tsv", "table"],
  ["log", "text"],
  ["md", "text"],
  ["odt", "text"],
  ["rtf", "text"],
  ["txt", "text"],
  ["png", "png"],
  ["jpeg", "jpg"],
  ["jpg", "jpg"],
  ["gif", "gif"],
  ["svg", "svg"],
  ["avif", "image"],
  ["bmp", "image"],
  ["heic", "image"],
  ["heif", "image"],
  ["ico", "image"],
  ["psd", "image"],
  ["tif", "image"],
  ["tiff", "image"],
  ["webp", "image"],
  ["mp4", "mp4"],
  ["mov", "mov"],
  ["avi", "video"],
  ["m4v", "video"],
  ["mkv", "video"],
  ["webm", "video"],
  ["wmv", "video"],
  ["mp3", "mp3"],
  ["wav", "wav"],
  ["aac", "audio"],
  ["aiff", "audio"],
  ["flac", "audio"],
  ["m4a", "audio"],
  ["ogg", "audio"],
  ["opus", "audio"],
  ["wma", "audio"],
  ["eml", "email"],
  ["msg", "email"],
  ["ics", "calendar"],
  ["otf", "font"],
  ["ttf", "font"],
  ["woff", "font"],
  ["woff2", "font"],
  ["7z", "zip"],
  ["bz2", "zip"],
  ["gz", "zip"],
  ["rar", "zip"],
  ["tar", "zip"],
  ["tgz", "zip"],
  ["xz", "zip"],
  ["zip", "zip"],
]);
