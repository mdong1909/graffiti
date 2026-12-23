import { useHydrated } from "@graffiti/client/useHydrated.ts";
import { ScrollArea } from "@mantine/core";
import type { ReactNode, Ref } from "react";

import classes from "./PaneScroll.module.css";

// MANTINE-WORKAROUND(scrollarea-overflow): ScrollArea renders its viewport with `overflow-y:
// hidden` and only switches it to `scroll` once its JavaScript has run, so until the page
// hydrates, or if it never does, the list can't scroll. Its viewport's own style comes after
// Mantine's, so this scrolls natively from the first paint; the bar is hidden either way. Drop it
// once Mantine renders the viewport scrollable on the server (checked against 9.9.0).
const VIEWPORT_PROPS = { style: { overflowY: "auto" } } as const;

/**
 * Scrolls a fixed pane's list: a sidebar's, a split view's. With a mouse on
 * macOS, the platform's bar would sit beside the list all the time, so it scrolls in Mantine's
 * ScrollArea instead: a thin bar while you scroll that fades out after, and edges that fade while
 * there's more that way. Scrolling itself stays the browser's, so momentum, find in page, and the
 * keyboard work as anywhere else. The page's own scroller stays native, with the platform's bar.
 *
 * It fills the height its parent gives it, so put it in a flex column, or give it a height. What
 * it holds can't fill its height in turn (a terminal, an iframe): those keep a plain element.
 */
export function PaneScroll({
  children,
  className,
  viewportRef,
}: {
  children: ReactNode;
  /** Sizes and places it: `flex: 1`, a height. Style what scrolls on a child of your own. */
  className?: string | undefined;
  /** The element that scrolls, for code that reads or sets where it's scrolled to. */
  viewportRef?: Ref<HTMLDivElement> | undefined;
}) {
  // MANTINE-WORKAROUND(scrollarea-measure): while a server-rendered page hydrates, ScrollArea
  // measures the list before its own state has settled and never measures it again until the list
  // resizes, so the bar has no thumb. Adding the scrollbar once hydrated measures it then, without
  // remounting the list and losing where it was scrolled to. Drop this, and render `scrollbars="y"`
  // always, once Mantine measures again after hydrating (checked against 9.9.0).
  const hydrated = useHydrated();
  return (
    <ScrollArea
      className={className === undefined ? classes.root : `${classes.root} ${className}`}
      classNames={{ scrollbar: classes.scrollbar, viewport: classes.viewport }}
      {...(viewportRef !== undefined && { viewportRef })}
      viewportProps={VIEWPORT_PROPS}
      type="scroll"
      scrollbars={hydrated ? "y" : false}
      scrollbarSize={8}
      scrollHideDelay={700}
      scrollFade
    >
      {children}
    </ScrollArea>
  );
}
