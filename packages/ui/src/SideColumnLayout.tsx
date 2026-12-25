import { scrollParent } from "@graffiti/client/scrollParent.ts";
import type { Shortcut } from "@graffiti/shared/shortcuts/define.ts";
import { ActionIcon, Group, Tooltip } from "@mantine/core";
import { useHotkeys } from "@mantine/hooks";
import { SidebarSimpleIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useId, useRef, useSyncExternalStore } from "react";
import type { CSSProperties, ReactNode } from "react";

import { KeyCaps } from "./KeyCaps.tsx";
import { ShortcutHint } from "./ShortcutHint.tsx";
import { useShortcut, useShortcutProps } from "./shortcuts/react.tsx";

import classes from "./SideColumnLayout.module.css";

type SideColumnStyle = CSSProperties & Record<"--side-column-width" | "--side-column-gap", string>;

/** A side column people can collapse, remembered per browser in a cookie of its own. */
export type SideColumnCollapse = {
  /**
   * The cookie that remembers it, named for this column so another page's choice doesn't
   * collide. It holds `collapsed` or `open`.
   */
  cookie: string;
  /** Whether the request's cookie says it's collapsed, read on the server so nothing flashes. */
  collapsed: boolean;
  /** What the column holds, for its button: `contents` makes Hide contents and Show contents. */
  label: string;
  /**
   * The shortcut that collapses and expands it, bound while the column shows and hinted on its
   * button. A string in Mantine's `useHotkeys` form is deprecated: declare it with `defineShortcut`.
   */
  shortcut?: Shortcut | string | undefined;
};

/** Every collapsible column's listener, told when any of their cookies changes. */
const collapseListeners = new Set<() => void>();

function subscribeToCollapse(listener: () => void): () => void {
  collapseListeners.add(listener);
  return () => {
    collapseListeners.delete(listener);
  };
}

/**
 * Whether a collapsible column is collapsed, and how to change it. The browser reads the cookie
 * itself, so the choice follows every page that shows the column, even one the server rendered
 * before it changed; the server's answer is only for the first render.
 */
function useCollapse(collapse: SideColumnCollapse | undefined): [boolean, () => void] {
  const cookie = collapse?.cookie;
  const collapsed = useSyncExternalStore(
    subscribeToCollapse,
    () =>
      cookie !== undefined &&
      document.cookie.split(";").some((part) => part.trim() === `${cookie}=collapsed`),
    () => collapse?.collapsed ?? false,
  );
  const toggle = useCallback(() => {
    if (cookie === undefined) {
      return;
    }
    document.cookie = `${cookie}=${collapsed ? "open" : "collapsed"}; path=/; max-age=31536000; samesite=lax`;
    for (const listener of collapseListeners) {
      listener();
    }
  }, [cookie, collapsed]);
  return [collapsed, toggle];
}

/**
 * A page's main column with a side column beside it that stays in view as the page scrolls: a
 * person's or a team's details, a list of topics or settings sections, an article's rail. One
 * that fits sticks under the header; a taller one scrolls with the page until its bottom shows,
 * then holds there, so all of it stays in reach. Narrow, the columns stack, or the side hides.
 * `fill` is for a column that holds a list too long for that, like a page tree: it's as tall as
 * the window and its list scrolls inside. `collapse` lets people hide the column to give the main
 * one the room. Not for the app's navigation (`Sidebar` in `@graffiti/shell/index.ts`).
 */
export function SideColumnLayout({
  side,
  sideWidth,
  placement = "start",
  gap = "var(--mantine-spacing-xl)",
  narrow = "stack",
  stackBelow = 640,
  sticky = true,
  fill = false,
  sideHeading,
  sideActions,
  collapse,
  children,
}: {
  side: ReactNode;
  /** The side column's width in pixels. */
  sideWidth: number;
  /** Which side it's on. It comes first in the page's order on the start, after on the end. */
  placement?: "start" | "end" | undefined;
  /** The space between the columns, as a CSS length or pixels. */
  gap?: string | number | undefined;
  /**
   * What the side does when the layout is under 640px wide, as on every phone: `stack` above
   * (start) or below (end) the main column, or `hide`, for a list the page links to another way.
   */
  narrow?: "stack" | "hide" | undefined;
  /**
   * How narrow the layout gets before a column that stacks does. 860 for one beside text, whose
   * lines would otherwise get too short to read well on a tablet.
   */
  stackBelow?: 640 | 860 | undefined;
  /**
   * Off while an `EditVeil` covers the page: a sticky column is a stacking context of its own,
   * so `EditSurface`s inside it couldn't rise above the veil.
   */
  sticky?: boolean | undefined;
  /**
   * As tall as the window under the header, for a list that scrolls inside itself: lay `side`
   * out as a column (`display: flex`, `min-height: 0`) whose list takes the space left and sets
   * its own `overflow-y: auto`.
   */
  fill?: boolean | undefined;
  /**
   * The column's heading, like the name of the site whose pages it lists. It leads the column's
   * top line, with `sideActions` and the collapse button at its end, so they take no line of
   * their own.
   */
  sideHeading?: ReactNode | undefined;
  /**
   * The column's actions, at the end of the heading's line: icon buttons with tooltips, like
   * `OpenInButton`'s `iconOnly` form or one opening search, then an `ActionsButton` (⋯) for the
   * rest. Each is drawn compact, the collapse button's size, whatever size it asks for. Stacked on
   * phones, they stay under the heading.
   */
  sideActions?: ReactNode | undefined;
  /**
   * A button at the end of the heading's line that hides the column, and a shortcut, remembered
   * per browser. Collapsed, the button stays at the column's top.
   */
  collapse?: SideColumnCollapse | undefined;
  children: ReactNode;
}) {
  const sideRef = useRef<HTMLDivElement>(null);
  const contentId = useId();
  const [collapsed, toggle] = useCollapse(collapse);
  const shortcut = collapse?.shortcut;
  useHotkeys(typeof shortcut === "string" ? [[shortcut, toggle]] : []);
  const shortcutProps = useShortcutProps(typeof shortcut === "string" ? null : (shortcut ?? null));
  // One observer measures the column and what scrolls it, and leaves the CSS to pick where it
  // sticks, so nothing listens to scrolling.
  useEffect(() => {
    const column = sideRef.current;
    if (!sticky || !column) {
      return;
    }
    const scroller = scrollParent(column);
    const observer = new ResizeObserver(() => {
      column.style.setProperty("--side-column-viewport", `${scroller.clientHeight}px`);
      column.style.setProperty(
        "--side-column-room",
        `${scroller.clientHeight - column.offsetHeight}px`,
      );
    });
    observer.observe(column);
    observer.observe(scroller);
    return () => {
      observer.disconnect();
      column.style.removeProperty("--side-column-viewport");
      column.style.removeProperty("--side-column-room");
    };
  }, [sticky]);

  const style: SideColumnStyle = {
    "--side-column-width": `${sideWidth}px`,
    "--side-column-gap": typeof gap === "number" ? `${gap}px` : gap,
  };
  const action = collapse && `${collapsed ? "Show" : "Hide"} ${collapse.label}`;
  const sideColumn = (
    <div
      ref={sideRef}
      className={classes.side}
      data-sticky={sticky || undefined}
      data-fill={fill || undefined}
    >
      {(sideHeading !== undefined || sideActions !== undefined || collapse) && (
        <div className={classes.head}>
          {sideHeading !== undefined && <div className={classes.heading}>{sideHeading}</div>}
          {sideActions !== undefined && <div className={classes.actions}>{sideActions}</div>}
          {collapse && (
            <Tooltip
              label={
                shortcut ? (
                  <Group gap={6} wrap="nowrap">
                    {action}
                    {typeof shortcut === "string" ? (
                      <KeyCaps keys={[shortcut]} />
                    ) : (
                      <ShortcutHint shortcut={shortcut} />
                    )}
                  </Group>
                ) : (
                  action
                )
              }
            >
              <ActionIcon
                className={classes.toggle}
                variant="subtle"
                color="gray"
                size={24}
                aria-label={action}
                aria-expanded={!collapsed}
                aria-controls={contentId}
                onClick={toggle}
                {...shortcutProps}
              >
                <SidebarSimpleIcon size={16} />
              </ActionIcon>
            </Tooltip>
          )}
        </div>
      )}
      <div id={contentId} className={classes.content}>
        {side}
      </div>
    </div>
  );
  const main = <div className={classes.main}>{children}</div>;
  return (
    <div className={classes.layout}>
      <div
        className={classes.columns}
        data-placement={placement}
        data-narrow={narrow}
        data-stack-below={stackBelow}
        data-collapsed={collapsed || undefined}
        style={style}
      >
        {placement === "start" ? sideColumn : main}
        {placement === "start" ? main : sideColumn}
      </div>
      {shortcut && typeof shortcut !== "string" && (
        <CollapseShortcut shortcut={shortcut} toggle={toggle} />
      )}
    </div>
  );
}

function CollapseShortcut({ shortcut, toggle }: { shortcut: Shortcut; toggle: () => void }) {
  useShortcut(shortcut, toggle);
  return null;
}
