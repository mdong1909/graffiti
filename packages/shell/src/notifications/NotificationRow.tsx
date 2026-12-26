import { firstName } from "@graffiti/shared/firstName.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { AppLink } from "@graffiti/ui/AppLink";
import { LineSentence } from "@graffiti/ui/lines/LineSentence";
import { Mark } from "@graffiti/ui/Mark";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { TimePlace } from "@graffiti/ui/timePlace";
import type { Icon } from "@phosphor-icons/react";

import classes from "./NotificationsBell.module.css";

type ShownTool = { name: string; icon: Icon; color: ToolColor };

/** The last thing that happened to something, as the bell shows it. */
export type ShownNotification = {
  id: string;
  /** What it's from. */
  tool: ShownTool;
  /** Who did it, or null when nobody is named. */
  actor: { name: string; avatarSrc?: string | undefined } | null;
  /** With `LINE_ACTOR` and `LINE_TARGET` where who did it and `title` go. */
  sentence: string;
  title: string;
  /** Null when it can't be opened any more. */
  href: string | null;
  /** In ms since the epoch. */
  at: number;
  /** How many things about it are new, this one included. */
  newCount: number;
};

/** Something that waits for the person, as the bell shows it. */
export type ShownAsk = {
  id: string;
  /** What it's from. */
  tool: ShownTool;
  title: string;
  /** Why it waits for them: "Your turn to sign". */
  reason: string;
  /** What its button says: "Sign". */
  action: string;
  /** Where they do it. */
  href: string;
};

/** One thing in the bell, on one line: who did it or its tool's mark, what happened, and a dot when it's new. */
export const NotificationRow = ({ notification }: { notification: ShownNotification }) => {
  const { tool, actor, sentence, title, href, at, newCount } = notification;
  const content = (
    <>
      <span className={classes.lead}>
        {newCount > 0 && (
          <span className={classes.unreadDot}>
            <StatusDot color="red" size={6} label={newCount > 1 ? `${newCount} new` : "New"} />
          </span>
        )}
        {actor ? (
          <AccountAvatar name={actor.name} src={actor.avatarSrc} size={20} />
        ) : (
          <Mark color={tool.color} icon={tool.icon} size="xs" label={tool.name} />
        )}
      </span>
      <span className={classes.sentence}>
        <LineSentence
          sentence={sentence}
          actor={actor ? firstName(actor.name) : "Someone"}
          target={<strong>{title}</strong>}
        />
      </span>
      <TimePlace value="column">
        <RelativeTime at={at} verb={tool.name} />
      </TimePlace>
    </>
  );

  return (
    <li>
      {href === null ? (
        <span className={classes.row}>{content}</span>
      ) : (
        <AppLink href={href} className={classes.row}>
          {content}
        </AppLink>
      )}
    </li>
  );
};

/** One thing that waits for the person. The whole card is the link, its button included. */
export const AskCard = ({ ask }: { ask: ShownAsk }) => {
  const { tool, title, reason, action, href } = ask;

  return (
    <li>
      <AppLink href={href} className={classes.ask}>
        <Mark color={tool.color} icon={tool.icon} size="sm" label={tool.name} />
        <span className={classes.askText}>
          <span className={classes.askTitle}>{title}</span>
          <span className={classes.askReason}>{reason}</span>
        </span>
        <span className={classes.askAction}>{action}</span>
      </AppLink>
    </li>
  );
};
