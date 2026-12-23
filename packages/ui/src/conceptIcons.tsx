import { atMostRegular, drawnIcon } from "./drawnIcon.tsx";

/**
 * Icons for concepts Phosphor has no icon for, drawn to Phosphor's grid and weights. Use them as
 * any Phosphor icon: `<ReviewIcon size={16} />`, or as a tool's, panel's, or mark's `icon`.
 */

/**
 * A review someone asked for: a star with its words beside it, as Carbon draws one. The star is as
 * tall as Phosphor's, its lower right arm given to three lines 40 apart. It never draws bold, so
 * the lines stay apart in a mark or a row status.
 */
export const ReviewIcon = atMostRegular(
  "ReviewIcon",
  drawnIcon("ReviewDrawnIcon", {
    outline: "M232,104.6L158.9,96L128,29L97.1,96L24,104.6L78.1,154.7L63.7,227L128,191",
    detail: "M168,136H224M168,176H224M168,216H200",
    shape: "M158.9,96L128,29L97.1,96L24,104.6L78.1,154.7L63.7,227L128,191Z",
  }),
);

/**
 * A blog post: a page with its headline over two lines of text, apart from a wiki page's open
 * book. The headline is two strokes laid together, so it reads bolder than the text.
 */
export const BlogPostIcon = drawnIcon("BlogPostIcon", {
  outline:
    "M64,40H192A8,8 0 0 1 200,48V208A8,8 0 0 1 192,216H64A8,8 0 0 1 56,208V48A8,8 0 0 1 64,40Z",
  detail: "M88,72H168M88,88H168M88,136H168M88,184H136",
  shape:
    "M64,40H192A8,8 0 0 1 200,48V208A8,8 0 0 1 192,216H64A8,8 0 0 1 56,208V48A8,8 0 0 1 64,40Z",
});

/**
 * Close to a limit: a gauge open at the bottom with its needle high on the scale, so it reads as
 * a meter near its top rather than a clock.
 */
export const LimitIcon = drawnIcon("LimitIcon", {
  outline: "M44.86,192A96,96 0 1 1 211.14,192",
  detail: "M128,144L184,112M124,144a4,4 0 1 0 8,0a4,4 0 1 0 -8,0",
  shape: "M44.86,192A96,96 0 1 1 211.14,192Z",
});

/**
 * On call: a pager, a rounded device with its screen and one button, since a phone reads as a
 * call. A device's corners are 16 at the center line.
 */
export const PagerIcon = drawnIcon("PagerIcon", {
  outline:
    "M56,72H200A16,16 0 0 1 216,88V168A16,16 0 0 1 200,184H56A16,16 0 0 1 40,168V88A16,16 0 0 1 56,72Z",
  detail:
    "M80,104H128A8,8 0 0 1 136,112V144A8,8 0 0 1 128,152H80A8,8 0 0 1 72,144V112A8,8 0 0 1 80,104ZM172,128a4,4 0 1 0 8,0a4,4 0 1 0 -8,0",
  shape:
    "M56,72H200A16,16 0 0 1 216,88V168A16,16 0 0 1 200,184H56A16,16 0 0 1 40,168V88A16,16 0 0 1 56,72Z",
});

/**
 * A secret taken out of text: Phosphor's key with a slash through it, the ring and the shaft cut
 * back where it passes as Phosphor cuts its eye. `redactedSecret.css` has the same lines as a mask,
 * for the chip in text.
 */
export const RemovedSecretIcon = drawnIcon("RemovedSecretIcon", {
  outline:
    "M100.2,55.8A72,72,0,1,1,194.3,159.3M89,127L40,176v48H72V200H96V176h24l7-7M48,40L208,216",
  detail: "M184,76a4,4,0,1,1-8,0a4,4,0,1,1,8,0",
  shape: "M100.2,55.8A72,72,0,1,1,194.3,159.3ZM89,127L40,176v48H72V200H96V176h24l7-7Z",
});

/**
 * Slower: a snail heading the way a bar grows, its shell a spiral over a long foot. Phosphor has a
 * rabbit and no snail.
 */
export const SnailIcon = drawnIcon("SnailIcon", {
  outline:
    "M42,112a58,58 0 1 0 116,0a58,58 0 1 0 -116,0M38,208H164A48,48 0 0 0 212,160V104M212,104L224,58M212,104L184,62",
  detail: "M130,112a30,30 0 1 0 -30,30",
  // The body is thicker here than its center line, so it holds its own under a solid shell.
  shape:
    "M42,112a58,58 0 1 0 116,0a58,58 0 1 0 -116,0ZM46,194H164A34,34 0 0 0 198,160V104A14,14 0 0 1 226,104V160A62,62 0 0 1 164,222H38A8,8 0 0 1 30,214A20,20 0 0 1 46,194Z",
});

/** Every glyph above, which its test draws in each weight. A new glyph joins this list. */
export const CONCEPT_GLYPHS = {
  ReviewIcon,
  BlogPostIcon,
  LimitIcon,
  PagerIcon,
  RemovedSecretIcon,
  SnailIcon,
};
