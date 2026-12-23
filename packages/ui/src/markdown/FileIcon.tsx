import { fileIcon } from "./codeIcons.ts";

import classes from "./pierre.module.css";

/** Pierre's icon for a file of this name, in its color, at 14px. */
export function FileIcon({ fileName }: { fileName: string }) {
  const icon = fileIcon(fileName);
  if (!icon) {
    return null;
  }
  return (
    <svg
      className={classes.icon}
      viewBox={icon.viewBox}
      style={{ color: icon.color }}
      aria-hidden
      // The icon's paths, from Pierre's own sprite sheet.
      dangerouslySetInnerHTML={{ __html: icon.body }}
    />
  );
}
