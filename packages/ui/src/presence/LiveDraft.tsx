import { useTextMarks } from "@graffiti/client/presence/textMarks.ts";
import type { PresencePerson } from "@graffiti/shared/presence/person.ts";
import { ACCENT_CLASS, accentStyle } from "@graffiti/shared/theme/color.ts";
import { useRef } from "react";

import { CursorTag } from "./CursorTag.tsx";
import { RemoteCaret } from "./RemoteCaret.tsx";
import { RemoteSelection } from "./RemoteSelection.tsx";

import classes from "./Presence.module.css";

/**
 * Someone else's draft as they write it, in the composer's place: their text in a box ringed in
 * their color, their tag and a pencil at its corner, and their caret and selection inside, the
 * caret with no tag of its own since the ring names them. Only for people the room lets see drafts
 * (`live`); everyone else sees `TypingIndicator`. `selection` is character offsets into `text`;
 * without one, the caret sits at the end.
 */
export function LiveDraft({
  writer,
  text,
  selection,
}: {
  writer: Pick<PresencePerson, "name" | "src" | "color">;
  text: string;
  selection?: { from: number; to: number } | undefined;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const from = selection?.from ?? text.length;
  const to = selection?.to ?? text.length;
  const [place] = useTextMarks(ref, [{ id: "writer", from, to, caret: to }]);
  return (
    <div
      className={`${ACCENT_CLASS} ${classes.draft}`}
      style={accentStyle(writer.color)}
      role="group"
      aria-label={`${writer.name}’s draft`}
    >
      <div ref={ref} className={classes.draftText}>
        {text}
        {place && <RemoteSelection color={writer.color} rects={place.rects} />}
        {place?.caret && <RemoteCaret person={writer} box={place.caret} tag={false} />}
      </div>
      <span className={classes.draftTag}>
        <CursorTag person={writer} editing />
      </span>
    </div>
  );
}
