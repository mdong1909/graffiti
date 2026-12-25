import type { ReactNode } from "react";

import type { Action } from "./actions.ts";
import { ActionsButton } from "./ActionsButton.tsx";
import { ContextMenu } from "./ContextMenu.tsx";
import { permalinkMenu, PermalinkTime } from "./permalink.ts";
import type { Permalink } from "./permalink.ts";
import { TimePlace } from "./timePlace.ts";

import classes from "./MessageBubble.module.css";

/**
 * What a person said in a conversation with an agent, in a bubble: the reader's own at the right,
 * and anyone else's at the left with their face, level with their name. The agent's words between
 * them are a `MessageRow`, at the full width, since they hold steps, tables, and code. In a
 * conversation of people alone, `MessageRow` draws everyone.
 *
 * What came with the words (`children`: pictures, files) sits under the bubble, then one quiet line:
 * the message's `state`, a `note` on how it came to be sent, its `actions` on hover, and when. Its
 * place is always there, so nothing moves as they come and go.
 *
 * It lines up with a `MessageRow` in the same column: the face is the row's mark, and the words
 * start where the row's do.
 */
export function MessageBubble({
  own,
  author,
  mark,
  time,
  words,
  waits = false,
  state,
  note,
  actions,
  continued = false,
  permalink,
  menu,
  menuLabel = "Message",
  className,
  children,
}: {
  /** The reader's own, at the right. It names no one, and `author` is only read aloud. */
  own: boolean;
  author: ReactNode;
  /** Their face, 28px, for someone else's. */
  mark?: ReactNode | undefined;
  /** When it was sent: a `ClockTime`, which links to the message. */
  time?: ReactNode | undefined;
  /** What they wrote, or nothing when they sent only what's in `children`. */
  words?: ReactNode | undefined;
  /** Not sent yet: the bubble is an outline until it is. */
  waits?: boolean | undefined;
  /** A `Badge` for its state: what it waits for. */
  state?: ReactNode | undefined;
  /** A few quiet words on it: "Sent by Priya". */
  note?: ReactNode | undefined;
  /** Icon buttons, shown on hover and focus. */
  actions?: ReactNode | undefined;
  /** Follows another from the same person, close under it and without their name. */
  continued?: boolean | undefined;
  /** Its link, from `usePermalink`. */
  permalink?: Permalink | null | undefined;
  /** Its menu's own items, beside Copy link. */
  menu?: (() => ReadonlyArray<Action>) | undefined;
  menuLabel?: string | undefined;
  className?: string | undefined;
  children?: ReactNode | undefined;
}) {
  const target = permalink?.target;
  const menuActions = permalinkMenu(permalink, menu);
  const when = time && (
    <TimePlace value="conversation">
      <PermalinkTime value={permalink?.href}>{time}</PermalinkTime>
    </TimePlace>
  );
  const more = menuActions && (
    <span className={classes.more}>
      <ActionsButton
        actions={menuActions}
        label={`More for this ${menuLabel.toLowerCase()}`}
        size="sm"
      />
    </span>
  );
  const bubble = (
    <article
      id={target?.id}
      ref={target?.ref}
      className={[classes.root, target?.className, className].filter(Boolean).join(" ")}
      data-permalink-target={target?.["data-permalink-target"]}
      data-self={own || undefined}
      data-waits={waits || undefined}
      data-continued={continued || undefined}
    >
      {own || continued ? (
        <span className={classes.aloud}>{author}</span>
      ) : (
        <>
          <span className={classes.face}>{mark}</span>
          <div className={classes.by}>
            <span className={classes.name}>{author}</span>
            <span className={classes.when}>{when}</span>
          </div>
        </>
      )}
      {words && (
        <div className={classes.bubble}>
          {words}
          {more}
        </div>
      )}
      {children && <div className={classes.with}>{children}</div>}
      {(own || continued || state || note || actions || (!words && more)) && (
        <div className={classes.under}>
          {actions && <span className={classes.actions}>{actions}</span>}
          {state}
          {note && <span className={classes.note}>{note}</span>}
          {(own || continued) && when}
          {!words && more}
        </div>
      )}
    </article>
  );
  return menuActions ? (
    <ContextMenu actions={menuActions} label={menuLabel}>
      {bubble}
    </ContextMenu>
  ) : (
    bubble
  );
}
