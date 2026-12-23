import { useKeepRow } from "@graffiti/client/long-list/keepRow.ts";
import { menuOpening } from "@graffiti/shared/contextMenuOpening.ts";
import { isElement, isFocusable, isNode } from "@graffiti/shared/dom.ts";
import { Menu, Portal } from "@mantine/core";
import { createContext, useContext, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";

import { ActionConfirm } from "./ActionConfirm.tsx";
import { ActionMenuDropdown } from "./ActionMenuDropdown.tsx";
import type { MenuLevel } from "./ActionMenuDropdown.tsx";
import { copiesLink, withLinkActions } from "./actions.ts";
import type { Action } from "./actions.ts";

import classes from "./ContextMenu.module.css";

/** One menu's part of the chain: its actions (or hand-rendered items), label, and link. */
interface Level {
  actions?: (() => ReadonlyArray<Action>) | undefined;
  items?: (() => ReactNode) | undefined;
  label?: string | undefined;
}

/** The levels of every `ContextMenu` around this one, innermost first. */
const Outer = createContext<ReadonlyArray<Level>>([]);

/**
 * A right-click menu for what it wraps, opened where the pointer is (or under the focused
 * element, from the keyboard's menu key), drawing the same `actions` as the surface's
 * `ActionsButton`. The menu orders them into groups, ends with what can't be undone in red
 * behind a confirmation, and opens choices as a submenu.
 *
 * Menus nest: the innermost one under the pointer opens with its own actions, then those of each
 * menu around it under its `label`, so a tile in a panel offers the tile's actions and then the
 * panel's. A link under the pointer adds Open in new tab and Copy link: to the surface's own
 * groups when it's the surface's `href`, otherwise ahead of everything.
 *
 * The browser's own menu is left alone in text fields, over selected text, with Shift held, and
 * inside a `NativeMenu`. Inside a rich editor it opens only over what the editor marks as not
 * editable, like an island.
 */
export function ContextMenu({
  actions,
  items,
  label,
  enabled = true,
  linkItems = true,
  href: areaHref,
  children,
}: {
  /** The surface's actions, read when the menu opens. */
  actions?: (() => ReadonlyArray<Action>) | undefined;
  /** Items rendered by hand, for menus not yet moved to `actions`. */
  items?: (() => ReactNode) | undefined;
  /** What the surface is, labeling its actions when they follow an inner surface's. */
  label?: string | undefined;
  enabled?: boolean | undefined;
  /**
   * Whether a link under the pointer adds Open in new tab and Copy link. Off for a menu whose own
   * items include them in an order of their own, like a reference in an editor.
   */
  linkItems?: boolean | undefined;
  /** What the whole area links to, so a right-click anywhere in it offers the link's items. */
  href?: string | undefined;
  children: ReactNode;
}) {
  const outer = useContext(Outer);
  const chain = enabled ? [{ actions, items, label }, ...outer] : outer;
  const [open, setOpen] = useState<{ x: number; y: number; href: string | null } | null>(null);
  const [confirming, setConfirming] = useState<Action | null>(null);
  // As `ActionsButton` does: the row stays in a long list while its menu is open.
  useKeepRow(open !== null || confirming !== null);
  // What had focus as the menu opened, which gets it back: the menu mounts open, so Mantine
  // doesn't note it.
  const focused = useRef<HTMLElement | SVGElement | null>(null);
  const close = () => {
    setOpen(null);
    focused.current?.focus({ preventScroll: true });
  };
  // Closed as soon as it's turned off, like a panel's when the homepage goes into edit mode.
  if (open && !enabled) {
    setOpen(null);
  }

  const onContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    if (!enabled) {
      return;
    }
    const { target, currentTarget } = event;
    const selection = window.getSelection();
    const at = menuOpening(
      {
        target: isElement(target) ? target : null,
        inArea: isNode(target) && currentTarget.contains(target),
        defaultPrevented: event.defaultPrevented,
        shiftKey: event.shiftKey,
        clientX: event.clientX,
        clientY: event.clientY,
      },
      {
        selection: selection && {
          isCollapsed: selection.isCollapsed,
          containsNode: (node, partly) => isNode(node) && selection.containsNode(node, partly),
        },
        base: window.location.href,
        areaHref,
      },
    );
    if (at) {
      event.preventDefault();
      const { activeElement } = document;
      focused.current =
        isFocusable(activeElement) && activeElement !== document.body ? activeElement : null;
      setOpen(at);
    }
  };

  return (
    <Outer.Provider value={chain}>
      <div className={classes.area} onContextMenu={onContextMenu}>
        {children}
      </div>
      {open && (
        <Portal>
          <Menu
            opened
            onChange={(opened) => !opened && close()}
            closeOnEscape={false}
            position="bottom-start"
            offset={2}
            width={240}
            shadow="md"
            withinPortal={false}
          >
            <Menu.Target>
              <span className={classes.anchor} style={{ left: open.x, top: open.y }} />
            </Menu.Target>
            <ActionMenuDropdown
              levels={menuLevels(chain, open.href, ownHref(areaHref), linkItems)}
              onClose={close}
              onConfirm={setConfirming}
            />
          </Menu>
        </Portal>
      )}
      <ActionConfirm action={confirming} onClose={() => setConfirming(null)} />
    </Outer.Provider>
  );
}

/** The area's own link, resolved like the one under the pointer, to tell the two apart. */
function ownHref(areaHref: string | undefined): string | undefined {
  return areaHref ? new URL(areaHref, window.location.href).href : undefined;
}

/**
 * The open menu's levels: the surface's own link actions join its groups, and a different link
 * under the pointer gets a level of its own, first.
 */
function menuLevels(
  chain: ReadonlyArray<Level>,
  href: string | null,
  own: string | undefined,
  linkItems: boolean,
): Array<MenuLevel> {
  const levels: Array<MenuLevel> = chain.map((level) => {
    const actions = level.actions?.();
    return {
      ...(level.label !== undefined && { label: level.label }),
      ...(actions !== undefined && { actions }),
      items: level.items?.(),
    };
  });
  if (!href || !linkItems) {
    return levels;
  }
  const [inner] = levels;
  if (inner?.actions && href === own) {
    levels[0] = { ...inner, actions: withLinkActions(inner.actions, href) };
    return levels;
  }
  // A surface around it that already copies this link (Copy link to section) keeps its own.
  const copied = levels.some((level) => level.actions && copiesLink(level.actions, href));
  const actions = withLinkActions([], href).filter((action) => !copied || action.copy !== href);
  return [{ actions }, ...levels];
}
