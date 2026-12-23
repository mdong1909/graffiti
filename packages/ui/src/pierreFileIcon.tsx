import { tintText } from "@graffiti/shared/theme/color.ts";
import type { Icon } from "@phosphor-icons/react";
import { forwardRef } from "react";

import { brandIcon } from "./brandIcon.tsx";
import { FILE_ICONS } from "./pierreFileIconToken.ts";
import type { FileIconToken } from "./pierreFileIconToken.ts";

/** Each icon, one-color and colored, made once, so asking on every render keeps the same one. */
const MADE_ICONS = new Map<string, Icon>();

/**
 * A file-type icon by its token: one built into Pierre's file tree (`@pierre/trees`), or one of
 * Graffiti's for the formats Pierre lacks (`fileFormatIcons.ts`). Its back layer is faded, and it's
 * fitted to Phosphor's size like every brand glyph. One-color in the current color by default;
 * `colored` draws it in its file type's color, unless given a `color`.
 * Find a file's token with `pierreFileIconToken`.
 */
export function pierreFileIcon(
  token: FileIconToken,
  { colored = false }: { colored?: boolean } = {},
): Icon {
  const key = `${token}:${colored}`;
  const made = MADE_ICONS.get(key);
  if (made) {
    return made;
  }
  const name = `PierreFile${token.charAt(0).toUpperCase()}${token.slice(1)}`;
  const { color: ownColor, paths } = FILE_ICONS[token];
  const Glyph = brandIcon({ name, paths });
  const color = colored ? ownColor : undefined;
  const FileIcon =
    color === undefined
      ? Glyph
      : forwardRef<SVGSVGElement, Parameters<typeof Glyph>[0]>(
          function ColoredFileIcon(props, ref) {
            return <Glyph ref={ref} {...props} color={props.color ?? tintText(color)} />;
          },
        );
  FileIcon.displayName = `${name}${color === undefined ? "" : "Colored"}Icon`;
  MADE_ICONS.set(key, FileIcon);
  return FileIcon;
}
