import type { ReactNode } from "react";

import type { Action } from "./actions.ts";
import { ContextMenu } from "./ContextMenu.tsx";
import { permalinkMenu, PermalinkTime } from "./permalink.ts";
import type { Permalink } from "./permalink.ts";
import { TimePlace } from "./timePlace.ts";

import classes from "./MessageRow.module.css";

/**
 * One message in a conversation: who said it, in a gutter beside the text, then a head with their
 * name, the time and model (`meta`), a state badge, and actions shown on hover, over the body.
 * Messages sit in one column at one width, so an agent's words and the steps between them read as
 * one document. What people say to an agent in a long conversation is a `MessageBubble`. A head too long for its line wraps, its meta
 * moving under the name. Every message names its author, so a handoff
 * from one agent to another shows.
 *
 * `size` is the gutter: 28 for an agent's transcript, with room between a message's parts; 36 for
 * people chatting, with the parts packed close, as in Slack. A message `continued` from the same
 * author (`continuesMessage` in `@graffiti/shared/messageRun.ts` says when) draws no head, and its
 * gutter (the time, usually) shows only on hover.
 *
 * Its time says one of two things. A chat, read in order, gives the time of day (`ClockTime` with
 * `timeOnly`, "10:42 AM") under a `DayDivider` for each day; comments on something, read for how
 * recent they are, give their age (`RelativeTime`, "3h"). Neither draws a clock or says "ago", and
 * both are always dimmed, so the words are what's read.
 *
 * Give it `permalink` (from `usePermalink`) and it can be linked to: it carries the id, lights
 * up when the address names it, has Copy link in its right-click menu, and its time (a
 * `RelativeTime` or `ClockTime` in `meta`, or in a continued message's gutter) links to it. `menu`
 * adds the message's other items (Copy text).
 */
export function MessageRow({
  author,
  mark,
  meta,
  state,
  actions,
  self = false,
  replaced = false,
  continued = false,
  size = 28,
  permalink,
  menu,
  menuLabel,
  className,
  children,
}: {
  /** Their name, which stays selectable. */
  author?: ReactNode | undefined;
  /** In the gutter: a photo, initials, an agent's `Mark`, or the time on a continued message. */
  mark?: ReactNode | undefined;
  /** After the name, dimmed: its time, and an agent's model. */
  meta?: ReactNode | undefined;
  /** A `Badge` after the meta for the message's state: Stopped, Rewound, Queued, Not sent. */
  state?: ReactNode | undefined;
  /** At the head's end, shown on hover and focus: rewind, fork, undo, retry. */
  actions?: ReactNode | undefined;
  /** The reader's own message, on a quiet wash so it's found while scrolling. */
  self?: boolean | undefined;
  /** Undone by a rewind: the body fades, the head stays readable. */
  replaced?: boolean | undefined;
  /** Follows the same author's last message: no head, and the gutter only on hover. */
  continued?: boolean | undefined;
  size?: 28 | 36 | undefined;
  /** Its link, from `usePermalink`. */
  permalink?: Permalink | null | undefined;
  /** Its right-click menu's own items, after Copy link. */
  menu?: (() => ReadonlyArray<Action>) | undefined;
  /** What the menu names it, when it follows an inner surface's: "Message". */
  menuLabel?: string | undefined;
  className?: string | undefined;
  children?: ReactNode | undefined;
}) {
  const target = permalink?.target;
  const menuActions = permalinkMenu(permalink, menu);
  const row = (
    <article
      id={target?.id}
      ref={target?.ref}
      className={[classes.root, target?.className, className].filter(Boolean).join(" ")}
      data-permalink-target={target?.["data-permalink-target"]}
      data-size={size}
      data-self={self || undefined}
      data-replaced={replaced || undefined}
      data-continued={continued || undefined}
    >
      <div className={classes.gutter}>
        {continued ? (
          <TimePlace value="gutter">
            <PermalinkTime value={permalink?.href}>{mark}</PermalinkTime>
          </TimePlace>
        ) : (
          mark
        )}
      </div>
      {/* Anyone's words: screenshots of the page blur them (feedback's redaction). */}
      <div className={classes.body}>
        {!continued && (
          <div className={classes.head}>
            <span className={classes.name}>{author}</span>
            {meta && (
              <span className={classes.meta}>
                <TimePlace value="conversation">
                  <PermalinkTime value={permalink?.href}>{meta}</PermalinkTime>
                </TimePlace>
              </span>
            )}
            {state}
            {actions && <span className={classes.actions}>{actions}</span>}
          </div>
        )}
        {children}
      </div>
    </article>
  );
  return menuActions ? (
    <ContextMenu actions={menuActions} label={menuLabel}>
      {row}
    </ContextMenu>
  ) : (
    row
  );
}
