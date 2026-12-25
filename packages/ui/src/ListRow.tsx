import { isExternalHref } from "@graffiti/shared/links.ts";
import type { RowStatusKind } from "@graffiti/shared/rowStatuses.ts";
import { UnstyledButton } from "@mantine/core";
import type { MantineColor } from "@mantine/core";
import { isValidElement } from "react";
import type { ComponentType, CSSProperties, ReactNode, ReactElement } from "react";

import type { Action } from "./actions.ts";
import { ActionsButton } from "./ActionsButton.tsx";
import { AppLink } from "./AppLink.tsx";
import { ContextMenu } from "./ContextMenu.tsx";
import { InsideLink } from "./InsideLink.tsx";
import { permalinkMenu, PermalinkTime, rowTarget } from "./permalink.ts";
import type { Permalink } from "./permalink.ts";
import { RedactedText } from "./RedactedSecret.tsx";
import { useRowPlace } from "./rowPlace.ts";
import { RowStatus } from "./RowStatus.tsx";
import { StatusDot } from "./StatusDot.tsx";
import { TimePlace } from "./timePlace.ts";

import classes from "./ListRow.module.css";

type TintVars = CSSProperties & Record<"--row-tint", string>;

/** What a row's `status` can be: why it's listed, or `unread`, a red dot. */
export type ListRowStatus = RowStatusKind | "unread";

/** What `ListRow` renders a link with, as Mantine's `component`: the app's router link. */
export type RowLinkComponent = ComponentType<{
  href: string;
  className?: string | undefined;
  title?: string | undefined;
  children: ReactNode;
}>;

/**
 * One row in a `RowList`: a mark (a `Mark` or an avatar), a title, a summary line or two,
 * and a time column (`RelativeTime`, `LiveFor`). The whole row is the link, which opens where its
 * href says: another site in a new tab, the app's own page in place (`AppLink`). With `onClick` it's a
 * button, for a list whose rows open beside it (the Inbox). A row with only a summary is a list's
 * last "View all" line. `unread` sets its title in bold and its summary in the text's color.
 * `end` holds a control of its own (a button) beside the link rather than inside it, and `start` one
 * before it (a checkbox, in a list people pick from). `actions`
 * gives the row a right-click menu and a ⋯ button that open the same list, with Open in new tab
 * and Copy link for its `href`. The ⋯ takes no room where the pointer can right-click: it shows
 * in place of the time when the keyboard reaches it, and always on touch screens, after the time
 * (see `ActionsButton`). In a `RowList variant="menu"`, already inside a dropdown, it's the
 * right-click menu alone. `detail` opens under the row, inside its `li`, for
 * what belongs to it: limit bars, sign-in steps, a short form.
 *
 * Given `permalink` (from `usePermalink`), the row carries the id, lights up when the address
 * names it, and has Copy link first in its menu; its `time` links to it unless the whole row is
 * already a link or a button.
 *
 * A row says why it's listed with one `status`, a kind from the shared vocabulary (`RowStatus`:
 * "Review", "Handed to you"), or `unread` for a red dot. It never repeats the summary, and a time
 * is never a status: it goes in `time`. One is the default, since a row of badges is hard to scan;
 * a second belongs only when it says something else that matters.
 *
 * Every row is as tall as its title and summary make it, whatever ends it: `time` sits on the
 * title's line and `status` under it on the summary's (or, without a time, in the middle of the row), each a line of fixed height, so a row with
 * a status is as tall as one without and a list's placeholder rows are exactly as tall as the
 * rows that replace them.
 */
export function ListRow({
  href,
  onClick,
  component: Link,
  mark,
  title,
  summary,
  extra,
  time,
  status,
  tint,
  dim = false,
  selected = false,
  unread = false,
  hint,
  start,
  end,
  actions,
  label,
  detail,
  permalink,
}: {
  href?: string | undefined;
  /** Makes the row a button instead of a link, for a list whose rows open beside it. */
  onClick?: (() => void) | undefined;
  /**
   * @deprecated The href decides: an absolute `http(s)` URL opens in a new tab, and anything else
   * in place. This is ignored; remove it.
   */
  external?: boolean | undefined;
  /**
   * The link to render the app's own pages with, like the router's `Link`. `AppLink` when left
   * out, and always for another site.
   */
  component?: RowLinkComponent | undefined;
  mark?: ReactNode | undefined;
  title?: ReactNode | undefined;
  summary?: ReactNode | undefined;
  /** A second summary line: a latest update, a quote. */
  extra?: ReactNode | undefined;
  /** On the title's line, at the row's end: `RelativeTime`, `LiveFor`, `CalendarDate`. */
  time?: ReactNode | undefined;
  /**
   * Under the time, on the summary's line, or in the middle of the row without a time: why the row is listed, as a kind (`RowStatus`), or
   * `unread` for a red dot, or a `Badge` for a state of its own. One at most; never stack another into `time`.
   */
  status?: ListRowStatus | ReactElement | undefined;
  /** A faint wash of a color, for the one row that must stand out (a major incident). */
  tint?: MantineColor | undefined;
  /** Faded, for something past or less relevant. */
  dim?: boolean | undefined;
  /** The one you're on, in a list of its siblings: the accent's light wash. */
  selected?: boolean | undefined;
  /** Something the viewer hasn't seen yet: the title bold, the summary as dark as the text. */
  unread?: boolean | undefined;
  /** The row's native tooltip, for text a line cuts short. */
  hint?: string | undefined;
  /**
   * A control before the row's mark, outside its link: a `Checkbox`. Inside a link it would open
   * the row as well as change.
   */
  start?: ReactNode | undefined;
  /** A control at the row's end, outside its link: Connect. */
  end?: ReactNode | undefined;
  /** What can be done to the row, read when its menu opens: see `Action`. */
  actions?: (() => ReadonlyArray<Action>) | undefined;
  /** What the row is, for its ⋯ button's name (“More for EXAMPLE-3920”). */
  label?: string | undefined;
  /** Content under the row, inside its `li` and above the next row's hairline; render it only while open. */
  detail?: ReactNode | undefined;
  /** Its link, from `usePermalink`. */
  permalink?: Permalink | null | undefined;
}) {
  const place = useRowPlace();
  // A row that links elsewhere copies that link as Copy link, so its own is Copy link to row.
  const menu = permalinkMenu(permalink, actions, href ? "Copy link to row" : undefined);
  // A time inside a row that's a link or a button can't be a link of its own.
  const timeHref = href || onClick ? undefined : permalink?.href;
  const content = (
    <>
      {mark}
      <span className={classes.text}>
        {title && (
          <span className={classes.title}>
            <RedactedText text={title} />
          </span>
        )}
        {summary && (
          <span className={classes.summary}>
            <RedactedText text={summary} />
          </span>
        )}
        {extra && (
          <span className={classes.summary}>
            <RedactedText text={extra} />
          </span>
        )}
      </span>
      {(time || status) && (
        <span
          className={classes.time}
          data-status={status ? "" : undefined}
          data-alone={time ? undefined : ""}
        >
          {time && (
            <span className={classes.when}>
              <span>
                <TimePlace value="column">
                  <PermalinkTime value={timeHref}>{time}</PermalinkTime>
                </TimePlace>
              </span>
            </span>
          )}
          {status && (
            <span className={classes.status}>
              {status === "unread" ? (
                <StatusDot color="red" size={6} label="Unread" />
              ) : isValidElement(status) ? (
                status
              ) : (
                <RowStatus kind={status} />
              )}
            </span>
          )}
        </span>
      )}
    </>
  );
  let row;
  if (onClick) {
    row = (
      <UnstyledButton className={classes.item} title={hint} onClick={onClick}>
        {content}
      </UnstyledButton>
    );
  } else if (!href) {
    row = (
      <span className={classes.item} title={hint}>
        {content}
      </span>
    );
  } else if (isExternalHref(href) || !Link) {
    row = (
      <AppLink href={href} className={classes.item} title={hint}>
        {content}
      </AppLink>
    );
  } else {
    row = (
      <Link href={href} className={classes.item} title={hint}>
        <InsideLink>{content}</InsideLink>
      </Link>
    );
  }
  const style: TintVars | undefined = tint
    ? { "--row-tint": `var(--mantine-color-${tint}-6)` }
    : undefined;
  return (
    <li
      {...place}
      {...rowTarget(permalink)}
      style={style}
      data-tint={tint ? "" : undefined}
      data-dim={dim ? "" : undefined}
      data-selected={selected ? "" : undefined}
      data-unread={unread ? "" : undefined}
      aria-current={selected ? "true" : undefined}
      data-start={start ? "" : undefined}
      data-end={end ? "" : undefined}
      data-detail={detail ? "" : undefined}
      data-actions-host={menu ? "" : undefined}
    >
      {menu ? (
        <ContextMenu actions={menu} href={href}>
          {start && <span className={classes.start}>{start}</span>}
          {row}
          {end && <span className={classes.end}>{end}</span>}
          <span className={classes.more}>
            <ActionsButton
              actions={menu}
              href={href}
              size="sm"
              label={label ? `More for ${label}` : undefined}
            />
          </span>
          {detail && <div className={classes.detail}>{detail}</div>}
        </ContextMenu>
      ) : (
        <>
          {start && <span className={classes.start}>{start}</span>}
          {row}
          {end && <span className={classes.end}>{end}</span>}
          {detail && <div className={classes.detail}>{detail}</div>}
        </>
      )}
    </li>
  );
}
