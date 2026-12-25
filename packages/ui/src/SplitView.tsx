import { use } from "react";
import type { CSSProperties, ReactNode } from "react";

import { PaneScroll } from "./PaneScroll.tsx";
import { SplitViewListLead } from "./SplitViewListLead.tsx";

import classes from "./SplitView.module.css";

/**
 * An email client's layout, for a page that fills the space under the header: a list down the
 * left at full height with its own scroll, and the open item filling the rest, divided by a
 * rule. A page with nothing to show there leaves `pane` out and the space stays empty, the same
 * on every page: no prompt to pick something, which the list already invites. On a phone, or in a window too narrow for both, only
 * one shows: the list, or the pane in its place, which then needs a Back of its own (`open` says
 * which). Whatever `SplitViewListLead` holds leads the list, scrolling with it.
 */
export function SplitView({
  listTop,
  list,
  pane,
  open,
  listWidth = 380,
  listLabel,
}: {
  /** Above the list, staying put as it scrolls: filters, tabs, a heading. */
  listTop?: ReactNode | undefined;
  list: ReactNode;
  /**
   * What fills the space beside the list: the open item, or a default one (Chat's latest
   * conversation). Left out, the space stays empty, with no prompt to pick something.
   */
  pane?: ReactNode | undefined;
  /** Whether a phone shows the pane in the list's place rather than the list. */
  open: boolean;
  /** The list column's width in px on wider screens. */
  listWidth?: number | undefined;
  /** What the list is, read out for its region: "Inbox". */
  listLabel?: string | undefined;
}) {
  const lead = use(SplitViewListLead);
  const style: CSSProperties & { "--split-list-width": string } = {
    "--split-list-width": `${listWidth}px`,
  };
  return (
    <div className={classes.frame}>
      <div className={classes.root} data-open={open || undefined} style={style}>
        <section className={classes.list} aria-label={listLabel}>
          {listTop && <div className={classes.listTop}>{listTop}</div>}
          <PaneScroll className={classes.listScroll}>
            {lead}
            {list}
          </PaneScroll>
        </section>
        <div className={classes.pane}>{pane}</div>
      </div>
    </div>
  );
}
