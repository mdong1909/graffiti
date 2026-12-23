import { tintText } from "@graffiti/shared/theme/color.ts";
import type { Icon } from "@phosphor-icons/react";
import { forwardRef } from "react";

import { brandIcon } from "./brandIcon.tsx";
import { PIERRE_FILE_ICONS } from "./pierreFileIcons.ts";
import type { PierreFileIconToken } from "./pierreFileIcons.ts";
import { pierreFileIconColor } from "./pierreFileIconToken.ts";

/** Each icon, one-color and colored, made once, so asking on every render keeps the same one. */
const FILE_ICONS = new Map<string, Icon>();

/**
 * A file-type icon built into Pierre's file tree (`@pierre/trees`), by its token: Pierre's paths,
 * its back layer faded, fitted to Phosphor's size like every brand glyph. One-color in the current
 * color by default; `colored` draws it in the color Pierre's colored set gives it, as the nearest of
 * Graffiti's, unless given a `color`. Find a file's token with `pierreFileIconToken`.
 */
export function pierreFileIcon(
  token: PierreFileIconToken,
  { colored = false }: { colored?: boolean } = {},
): Icon {
  const key = `${token}:${colored}`;
  const made = FILE_ICONS.get(key);
  if (made) {
    return made;
  }
  const name = `PierreFile${token.charAt(0).toUpperCase()}${token.slice(1)}`;
  const Glyph = brandIcon({ name, paths: PIERRE_FILE_ICONS[token].paths });
  const color = colored ? pierreFileIconColor(token) : undefined;
  const FileIcon =
    color === undefined
      ? Glyph
      : forwardRef<SVGSVGElement, Parameters<typeof Glyph>[0]>(
          function ColoredFileIcon(props, ref) {
            return <Glyph ref={ref} {...props} color={props.color ?? tintText(color)} />;
          },
        );
  FileIcon.displayName = `${name}${color === undefined ? "" : "Colored"}Icon`;
  FILE_ICONS.set(key, FileIcon);
  return FileIcon;
}
