import type { PresencePerson } from "@graffiti/shared/presence/person.ts";
import { ACCENT_CLASS, accentStyle } from "@graffiti/shared/theme/color.ts";
import type { CSSProperties } from "react";

import { CursorTag } from "./CursorTag.tsx";

import classes from "./Presence.module.css";

/** The approved dart: an arrowhead with no tail, its tip at (3, 2) in a 16 × 21 box. */
const DART = "M3 2 L15.9 9.8 L9.1 10.2 L6.9 16.6 Z";

/**
 * Someone else's pointer: the dart in their color with a thin white edge, and their tag under it,
 * folded while they're idle. `x` and `y` are where its tip points, in pixels from the top left of
 * the nearest positioned ancestor, which the app works out from what it was anchored to. It glides
 * between positions, so updates a few times a second still move smoothly. `pressed` plays the
 * press, for the moment they click; put a `ClickRipple` under it as they do. Hidden from screen
 * readers, which hear who's here from the people list instead.
 */
export function RemoteCursor({
  person,
  x,
  y,
  idle = false,
  pressed = false,
}: {
  person: Pick<PresencePerson, "name" | "src" | "color">;
  x: number;
  y: number;
  idle?: boolean;
  pressed?: boolean;
}) {
  const style: CSSProperties = {
    ...accentStyle(person.color),
    transform: `translate(${x - 3}px, ${y - 2}px)`,
  };
  return (
    <span className={`${ACCENT_CLASS} ${classes.cursor}`} style={style} aria-hidden>
      <svg
        className={classes.arrow}
        data-press={pressed || undefined}
        width={16}
        height={21}
        viewBox="0 0 16 21"
      >
        <path d={DART} />
      </svg>
      <span className={classes.cursorTag}>
        <CursorTag person={person} idle={idle} />
      </span>
    </span>
  );
}
