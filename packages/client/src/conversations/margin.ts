import { createContext, useContext } from "react";

/** Below this width beside the margin, the text would be too narrow to read, so notes fold. */
export const MARGIN_MIN_TEXT = 360;

/** The space between notes the margin pushes apart. */
export const MARGIN_NOTE_GAP = 8;

/** A note as the margin places it: where its passage wants it and how tall it is. */
export interface MarginNotePlacement {
  /** Its passage's top, from the margin's top. */
  wanted: number;
  height: number;
}

/**
 * Each note's top, in the order given (its passages' order): level with its passage, or just
 * below the note above when that one runs long, so none overlap. `from` is the highest the first
 * may go, where a note of the text above ends.
 */
export function marginTops(
  notes: ReadonlyArray<MarginNotePlacement>,
  gap: number = MARGIN_NOTE_GAP,
  from: number = 0,
): Array<number> {
  let floor = Math.max(0, from);
  return notes.map(({ wanted, height }) => {
    const top = Math.max(wanted, floor);
    floor = top + height + gap;
    return top;
  });
}

/** Whether a margin `width` wide leaves too little room for its text in `available`. */
export function marginFolds(available: number, width: number, gap: number): boolean {
  return available - width - gap < MARGIN_MIN_TEXT;
}

/**
 * What a `CommentMargin` tells its blocks: the column notes go in, null until it's measured or
 * while they fold under their paragraphs; whether they fold, null until it's measured; and how a
 * note reports its element, so the margin can place it.
 */
export interface CommentMarginState {
  column: HTMLElement | null;
  folded: boolean | null;
  register: (element: HTMLElement) => () => void;
}

/** One `CommentMargin`'s parts, for what places its notes. */
export interface PlacedMargin {
  /** Its text and margin. */
  root: HTMLElement;
  /** The margin its notes are in. */
  column: HTMLElement;
  notes: ReadonlySet<HTMLElement>;
}

/** What a `CommentMarginGroup` tells the margins in it, which leave placing their notes to it. */
export interface CommentMarginGroupState {
  /** Adds a margin, read each time the group places its notes, and returns what removes it. */
  add: (margin: () => PlacedMargin | null) => () => void;
  /** Places the group's notes again before the next frame. */
  schedule: () => void;
}

const CommentMarginGroupContext = createContext<CommentMarginGroupState | null>(null);

export const CommentMarginGroupProvider = CommentMarginGroupContext.Provider;

export function useCommentMarginGroup(): CommentMarginGroupState | null {
  return useContext(CommentMarginGroupContext);
}

const CommentMarginContext = createContext<CommentMarginState | null>(null);

export const CommentMarginProvider = CommentMarginContext.Provider;

export function useCommentMargin(): CommentMarginState | null {
  return useContext(CommentMarginContext);
}

/** The attribute a passage carries, naming its anchor, for the margin to find it by. */
export const ANCHOR_ATTRIBUTE = "data-comment-anchor";

/** The attribute a placed note carries, naming the anchor it's about. */
export const NOTE_ATTRIBUTE = "data-comment-note";
