/** What these read of the element under the pointer; any DOM `Element` is one. */
export interface MenuElement {
  closest(selector: string): MenuElement | null;
  getAttribute(name: string): string | null;
  getBoundingClientRect(): { readonly left: number; readonly bottom: number };
}

/** What a right-click needs to say about where it happened. */
export interface ContextMenuEvent {
  /** The element under the pointer, or `null` when it isn't one. */
  readonly target: MenuElement | null;
  /**
   * Whether it's in the area's own DOM. React bubbles events through portals, so a right-click in
   * a row's dropdown or a modal opened from the area reaches it from outside.
   */
  readonly inArea: boolean;
  readonly defaultPrevented: boolean;
  readonly shiftKey: boolean;
  readonly clientX: number;
  readonly clientY: number;
}

/**
 * Where a `ContextMenu` opens for a right-click, and the link it's about, or `null` to leave the
 * browser's own menu. It's left alone in text fields, over selected text, with Shift held, inside
 * a `NativeMenu` (`data-native-menu`: a terminal, an embedded browser), and for clicks in
 * something portalled out of the area (a row's own dropdown, a modal): React bubbles those
 * through the portal, but they aren't the area's.
 */
export function menuOpening(
  event: ContextMenuEvent,
  {
    selection,
    base,
    areaHref,
  }: {
    selection: {
      readonly isCollapsed: boolean;
      containsNode(node: MenuElement, partly: boolean): boolean;
    } | null;
    base: string;
    areaHref?: string | undefined;
  },
): { x: number; y: number; href: string | null } | null {
  const { target } = event;
  if (
    !target ||
    !event.inArea ||
    event.defaultPrevented ||
    event.shiftKey ||
    target.closest("[data-native-menu]")
  ) {
    return null;
  }
  const editable = target.closest("input, textarea, [contenteditable]");
  if (editable && editable.getAttribute("contenteditable") !== "false") {
    return null;
  }
  // A selected island is one thing rather than text: its menu still opens.
  if (
    selection &&
    !selection.isCollapsed &&
    selection.containsNode(target, true) &&
    editable?.getAttribute("contenteditable") !== "false"
  ) {
    return null;
  }
  const link = target.closest("a[href]");
  const raw = link?.getAttribute("href") ?? areaHref;
  const href = raw ? new URL(raw, base).href : null;
  let { clientX: x, clientY: y } = event;
  // From the keyboard there's no pointer; open under what has focus.
  if (x === 0 && y === 0) {
    const rect = (link ?? target).getBoundingClientRect();
    x = rect.left;
    y = rect.bottom;
  }
  return { x, y, href };
}
