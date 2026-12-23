import type { ToolColor } from "@graffiti/shared/theme/color.ts";

import {
  PIERRE_COMPLETE_EXTENSION_TOKENS,
  PIERRE_FILE_EXTENSION_TOKENS,
  PIERRE_FILE_ICONS,
  PIERRE_FILE_NAME_TOKENS,
} from "./pierreFileIcons.ts";
import type { PierreFileIconToken, PierreIconColor } from "./pierreFileIcons.ts";

/** Which of Pierre's icon sets to resolve in: `standard` has the common languages, `complete` all. */
export type PierreFileIconSet = "standard" | "complete";

/**
 * The icon Pierre's file tree draws for a file: by its whole name (`package.json`), then by each
 * extension from the longest (`config.ts`, then `ts`), and `default` when nothing matches. Takes a
 * name or a path, in any case. Pierre's own resolver, run on its own tables.
 */
export function pierreFileIconToken(
  fileName: string,
  set: PierreFileIconSet = "complete",
): PierreFileIconToken {
  const name = (fileName.split("/").at(-1) ?? fileName).toLowerCase();
  const inSet = (token: PierreFileIconToken | undefined) =>
    token !== undefined && (set === "complete" || PIERRE_FILE_ICONS[token].set === "standard")
      ? token
      : undefined;
  const byName = inSet(PIERRE_FILE_NAME_TOKENS.get(name));
  if (byName) {
    return byName;
  }
  const segments = name.split(".");
  for (let index = 1; index < segments.length; index++) {
    const extension = segments.slice(index).join(".");
    const token =
      (set === "complete" ? PIERRE_COMPLETE_EXTENSION_TOKENS.get(extension) : undefined) ??
      inSet(PIERRE_FILE_EXTENSION_TOKENS.get(extension));
    if (token) {
      return token;
    }
  }
  return "default";
}

/** Pierre's palette in Graffiti's: the nearest of its colors to each of Pierre's. */
const GRAFFITI_COLORS: Readonly<Record<PierreIconColor, ToolColor | "gray">> = {
  blue: "blue",
  cyan: "cyan",
  gray: "gray",
  green: "green",
  // Pierre's indigo is a purple; Graffiti's is a blue.
  indigo: "violet",
  mauve: "gray",
  orange: "orange",
  pink: "pink",
  purple: "grape",
  red: "red",
  teal: "teal",
  vermilion: "red",
  yellow: "yellow",
};

/**
 * The color an icon takes in Pierre's colored set, as the nearest of Graffiti's, or `undefined` for
 * the few Pierre leaves in the text's color.
 */
export function pierreFileIconColor(token: PierreFileIconToken): ToolColor | "gray" | undefined {
  const { color } = PIERRE_FILE_ICONS[token];
  return color === undefined ? undefined : GRAFFITI_COLORS[color];
}
