/**
 * The widths dialogs and floating panels come in, in px: `xs` for a confirmation, `sm` for nearly
 * everything (forms, lists, panels), `md` for pickers and Help, `lg` for details with code, `xl`
 * for previews side by side.
 */
export const OVERLAY_SIZES = { xs: 400, sm: 480, md: 560, lg: 720, xl: 1120 } as const;

/** One of `OVERLAY_SIZES`, or `full`, the whole window. */
export type OverlaySize = keyof typeof OVERLAY_SIZES | "full";

/**
 * What the footer's start says: an error when there is one, in place of the note, or the
 * note, or nothing.
 */
export function footerMessage<T>(
  note: T | null | undefined,
  error: T | null | undefined,
): { kind: "error" | "note"; content: T } | null {
  if (error !== null && error !== undefined && error !== "" && error !== false) {
    return { kind: "error", content: error };
  }
  if (note !== null && note !== undefined && note !== "" && note !== false) {
    return { kind: "note", content: note };
  }
  return null;
}

/**
 * How many columns `ChoiceCards` lays its options out in on a wide screen: two or three in
 * one row, four as two by two. Phones always get one.
 */
export function choiceColumns(count: number): 1 | 2 | 3 {
  if (count <= 1) {
    return 1;
  }
  return count === 3 ? 3 : 2;
}
