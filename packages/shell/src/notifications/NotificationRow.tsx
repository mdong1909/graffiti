import { LINE_ACTOR } from "@graffiti/shared/lines/lineSentence.ts";
import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import { LineSentence } from "@graffiti/ui/lines/LineSentence";
import { ListRow } from "@graffiti/ui/ListRow";
import { Mark } from "@graffiti/ui/Mark";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { StatusDot } from "@graffiti/ui/StatusDot";
import type { Icon } from "@phosphor-icons/react";

import classes from "./NotificationsBell.module.css";

/** The last thing that happened to something, as the bell shows it. */
export type ShownNotification = {
  id: string;
  /** What it's from. */
  tool: { name: string; icon: Icon; color: ToolColor };
  /** Who did it, or null when nobody is named. */
  actor: { name: string; avatarSrc?: string | undefined } | null;
  /** With `LINE_ACTOR` and `LINE_TARGET` where who did it and `title` go. */
  sentence: string;
  title: string;
  /** What was said, or a reason. */
  detail: string | null;
  /** Null when it can't be opened any more. */
  href: string | null;
  /** In ms since the epoch. */
  at: number;
  /** How many things about it are new, this one included. */
  newCount: number;
};

/** One thing in the bell: who did it or its tool's mark, what happened, and how much more is new. */
export const NotificationRow = ({ notification }: { notification: ShownNotification }) => {
  const { tool, actor, sentence, title, detail, href, at, newCount } = notification;
  const isNew = newCount > 0;
  const target = (
    <span className={classes.target} style={toolColorVars(tool.color)}>
      {actor && <tool.icon size={13} weight="bold" aria-label={tool.name} />}
      {title}
    </span>
  );
  const more = newCount > 1 && <span className={classes.more}>{` and ${newCount - 1} more`}</span>;
  // Their name is the row's title and what they did goes under it, unless the sentence starts another way.
  const afterActor =
    actor && sentence.startsWith(LINE_ACTOR) ? sentence.slice(LINE_ACTOR.length).trim() : null;

  return (
    <ListRow
      href={href ?? undefined}
      label={title}
      unread={isNew}
      mark={
        <span className={classes.lead}>
          {isNew && (
            <span className={classes.unreadDot}>
              <StatusDot color="red" size={6} label="New" />
            </span>
          )}
          {actor ? (
            <AccountAvatar name={actor.name} src={actor.avatarSrc} size={28} />
          ) : (
            <Mark color={tool.color} icon={tool.icon} size="sm" label={tool.name} />
          )}
        </span>
      }
      title={
        afterActor === null ? (
          <>
            <LineSentence sentence={sentence} actor={actor?.name ?? "Someone"} target={target} />
            {more}
          </>
        ) : (
          actor?.name
        )
      }
      summary={
        afterActor === null ? undefined : (
          <>
            <LineSentence sentence={afterActor} target={target} />
            {more}
          </>
        )
      }
      extra={detail ?? undefined}
      time={<RelativeTime at={at} verb={tool.name} />}
    />
  );
};
