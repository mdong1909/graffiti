import { ANCHOR_ATTRIBUTE } from "@graffiti/client/conversations/margin.ts";
import type { ReactNode } from "react";

import { CommentAnchorMarker } from "./CommentAnchorMarker.tsx";

import classes from "./CommentMargin.module.css";

/**
 * Where a passage's note stands: `open` while it's waiting (tinted), `active` while its note is
 * pointed at or focused (tinted more), and `resolved` once it's answered or settled (underlined).
 */
export type CommentAnchorState = "open" | "active" | "resolved";

/**
 * A passage with a note about it: highlighted by its state and followed by its number, which the
 * note in the `CommentMargin` shows too. `anchor` names the note the margin lines up with it; the
 * margin marks the passage active itself while its note is pointed at or focused.
 */
export function CommentAnchor({
  anchor,
  n,
  state = "open",
  children,
}: {
  /** Unique in its margin: the note's id. */
  anchor: string;
  /** Its number, shown after it; left out, the passage is highlighted alone. */
  n?: number | undefined;
  state?: CommentAnchorState | undefined;
  children: ReactNode;
}) {
  return (
    <>
      <mark className={classes.anchor} data-state={state} {...{ [ANCHOR_ATTRIBUTE]: anchor }}>
        {children}
      </mark>
      {n !== undefined && <CommentAnchorMarker n={n} state={state} />}
    </>
  );
}
