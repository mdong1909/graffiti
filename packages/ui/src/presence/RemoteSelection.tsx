import type { TextBox } from "@graffiti/client/presence/textMarks.ts";
import { ACCENT_CLASS, accentStyle } from "@graffiti/shared/theme/color.ts";

import classes from "./Presence.module.css";

/**
 * Someone else's selection: their color's wash behind each line it covers, blended (multiply on
 * light, screen on dark) so overlapping selections mix and the text stays readable rather than
 * one hiding another. `rects` are from `useTextMarks`.
 */
export function RemoteSelection({
  color,
  rects,
}: {
  color: string;
  rects: ReadonlyArray<TextBox>;
}) {
  return rects.map((box) => (
    <span
      key={`${box.left},${box.top}`}
      className={`${ACCENT_CLASS} ${classes.selection}`}
      style={{
        ...accentStyle(color),
        left: box.left,
        top: box.top + 1,
        width: box.width,
        height: box.height - 2,
      }}
      aria-hidden
    />
  ));
}
