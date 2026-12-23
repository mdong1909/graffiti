import { NOTE_ATTRIBUTE, useCommentMargin } from "@graffiti/client/conversations/margin.ts";
import { Paper } from "@mantine/core";
import { useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

import classes from "./CommentMargin.module.css";

/** A note about one passage: the `CommentAnchor` it lines up with, and what the margin shows. */
export interface CommentMarginNote {
  /** The passage's `anchor`. */
  anchor: string;
  /** Usually a `ConversationThread` or `ConversationPreview` with `density="margin"`. */
  note: ReactNode;
}

/** A note's card: the margin draws it, so what's inside draws none. */
export function NoteCard({ children }: { children: ReactNode }) {
  return (
    <Paper withBorder radius="md" p="var(--graffiti-card-padding)" className={classes.card}>
      {children}
    </Paper>
  );
}

/** A note in the margin, reporting its element so the margin can line it up. */
export function PlacedNote({
  anchor,
  register,
  children,
}: {
  anchor: string;
  register: (element: HTMLElement) => () => void;
  children: ReactNode;
}) {
  const element = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => (element.current ? register(element.current) : undefined), [register]);
  return (
    <div ref={element} className={classes.note} {...{ [NOTE_ATTRIBUTE]: anchor }}>
      <NoteCard>{children}</NoteCard>
    </div>
  );
}

/**
 * A paragraph or so of a `CommentMargin`'s text, with the notes about its passages: in the margin
 * beside it, or folded under it where the margin doesn't fit. Outside a `CommentMargin` its notes
 * always fold.
 */
export function CommentMarginBlock({
  notes = [],
  children,
}: {
  notes?: ReadonlyArray<CommentMarginNote> | undefined;
  children: ReactNode;
}) {
  const margin = useCommentMargin();
  const column = margin?.column ?? null;
  return (
    <div className={classes.block}>
      {children}
      {notes.length > 0 &&
        (column !== null && margin !== null ? (
          notes.map(({ anchor, note }) =>
            createPortal(
              <PlacedNote anchor={anchor} register={margin.register}>
                {note}
              </PlacedNote>,
              column,
              anchor,
            ),
          )
        ) : (
          <div className={classes.folded}>
            {notes.map(({ anchor, note }) => (
              <div key={anchor} {...{ [NOTE_ATTRIBUTE]: anchor }}>
                <NoteCard>{note}</NoteCard>
              </div>
            ))}
          </div>
        ))}
    </div>
  );
}
