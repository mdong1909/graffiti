import {
  ANCHOR_ATTRIBUTE,
  MARGIN_NOTE_GAP,
  NOTE_ATTRIBUTE,
  marginTops,
} from "@graffiti/client/conversations/margin.ts";
import type { PlacedMargin } from "@graffiti/client/conversations/margin.ts";

/** How far above its passage a note's card starts, so its first line sits level with it. */
const CARD_INSET = 8;

/**
 * Places the notes of `margins`, given in the page's order: each level with its passage, or below
 * the note above it, its own margin's or an earlier one's. Returns where the last one ends, from
 * the window's top, or null when there are none.
 */
export function placeNotes(margins: ReadonlyArray<PlacedMargin>): number | null {
  let end: number | null = null;
  for (const { root, column, notes } of margins) {
    if (notes.size === 0 || column.offsetParent === null) {
      continue;
    }
    const origin = column.getBoundingClientRect().top;
    const placed = [...notes]
      .map((note) => {
        const anchor = note.getAttribute(NOTE_ATTRIBUTE) ?? "";
        const passage = root.querySelector(`[${ANCHOR_ATTRIBUTE}="${CSS.escape(anchor)}"]`);
        const wanted =
          passage === null ? 0 : passage.getBoundingClientRect().top - origin - CARD_INSET;
        return { note, wanted: Math.max(0, wanted), height: note.offsetHeight };
      })
      .sort((a, b) => a.wanted - b.wanted);
    const tops = marginTops(
      placed,
      MARGIN_NOTE_GAP,
      end === null ? 0 : end + MARGIN_NOTE_GAP - origin,
    );
    for (const [index, { note, height }] of placed.entries()) {
      const top = tops[index] ?? 0;
      note.style.top = `${top}px`;
      end = origin + top + height;
    }
  }
  return end;
}
