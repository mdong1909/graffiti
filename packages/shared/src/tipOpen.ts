/**
 * When an info icon's explanation shows (`TipPopover`): while the pointer rests on the icon or
 * its popover, while the keyboard is on the icon, and from a click or tap until another click,
 * a click outside, or Esc. Kept apart from React so the rules can be tested.
 */
export type TipOpenState = {
  /** The pointer rests on the icon or the popover, past the open delay. */
  hovered: boolean;
  /** The keyboard is on the icon or inside the popover. */
  focused: boolean;
  /** A click or tap opened it, so it stays until dismissed. */
  pinned: boolean;
};

export type TipOpenEvent = "hover" | "unhover" | "focus" | "blur" | "click" | "dismiss";

export const TIP_CLOSED: TipOpenState = { hovered: false, focused: false, pinned: false };

/**
 * Hover waits a moment so passing over an icon doesn't flash it, and closing waits long enough
 * to move the pointer onto the popover to click a link in it.
 */
export const TIP_DELAYS = { openMs: 150, closeMs: 250 } as const;

export function tipOpenReducer(state: TipOpenState, event: TipOpenEvent): TipOpenState {
  switch (event) {
    case "hover":
      return { ...state, hovered: true };
    case "unhover":
      return { ...state, hovered: false };
    case "focus":
      return { ...state, focused: true };
    case "blur":
      return { ...state, focused: false };
    // A click on an open, pinned tip closes it; on any other it pins it, so the click that
    // follows a hover keeps it rather than closing what's being read.
    case "click":
      return state.pinned ? TIP_CLOSED : { ...state, pinned: true };
    case "dismiss":
      return TIP_CLOSED;
  }
}

export function isTipOpen(state: TipOpenState): boolean {
  return state.hovered || state.focused || state.pinned;
}
