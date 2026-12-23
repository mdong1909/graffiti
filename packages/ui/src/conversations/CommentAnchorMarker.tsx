import type { CommentAnchorState } from "./CommentAnchor.tsx";

import classes from "./CommentMargin.module.css";

/**
 * The footnote number that ties a passage to its note in the margin, where lines wrap or the
 * margin folds under the paragraph. Teal once the note is resolved.
 */
export function CommentAnchorMarker({
  n,
  state = "open",
}: {
  n: number;
  state?: CommentAnchorState | undefined;
}) {
  return (
    <sup className={classes.marker} data-state={state} aria-label={`Note ${n}`}>
      {n}
    </sup>
  );
}
