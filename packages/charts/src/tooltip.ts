/** The box a tooltip stays inside, in the same pixels as the point it describes. */
export interface ChartTooltipBounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** How far a tooltip sits from the point it describes. */
export const TOOLTIP_OFFSET = 10;

/** Where a tooltip's top-left corner goes, in the same pixels as the point it's beside. */
export interface TooltipPlacement {
  left: number;
  top: number;
}

/**
 * Where a tooltip `width` by `height` goes for the point at `x`, `y`: just right of it, or just
 * left when it would run past the right edge, and never before the left; just below it, moved up
 * to stay inside the bottom. `ChartTooltip` places itself with this in the window, so none covers
 * what it describes or runs off the screen.
 */
export function placeTooltip(
  x: number,
  y: number,
  width: number,
  height: number,
  bounds: ChartTooltipBounds,
): TooltipPlacement {
  const right = x + TOOLTIP_OFFSET;
  const left =
    right + width > bounds.right ? Math.max(bounds.left, x - TOOLTIP_OFFSET - width) : right;
  const top = Math.max(bounds.top, Math.min(y + TOOLTIP_OFFSET, bounds.bottom - height));
  return { left, top };
}
