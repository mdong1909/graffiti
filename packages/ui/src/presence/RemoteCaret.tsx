import type { TextBox } from "@graffiti/client/presence/textMarks.ts";
import type { PresencePerson } from "@graffiti/shared/presence/person.ts";
import { ACCENT_CLASS, accentStyle } from "@graffiti/shared/theme/color.ts";

import { CursorTag } from "./CursorTag.tsx";

import classes from "./Presence.module.css";

/**
 * Someone else's caret: a thin line in their color that never blinks (only yours does, so you
 * find it among theirs), with their tag above it and the tag's face centered on the line. It
 * glides as they type. Idle drops the tag and keeps the line; `tag={false}` drops it for good,
 * inside a `FieldRing` that already names them. `box` is from `useTextMarks`.
 */
export function RemoteCaret({
  person,
  box,
  idle = false,
  tag = true,
}: {
  person: Pick<PresencePerson, "name" | "src" | "color">;
  box: TextBox;
  idle?: boolean;
  tag?: boolean;
}) {
  return (
    <span
      className={`${ACCENT_CLASS} ${classes.caret}`}
      style={{
        ...accentStyle(person.color),
        left: box.left,
        top: box.top + 1,
        height: box.height - 2,
      }}
      aria-hidden
    >
      {tag && !idle && (
        <span className={classes.caretTag}>
          <CursorTag person={person} />
        </span>
      )}
    </span>
  );
}
