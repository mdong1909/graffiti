import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { EventLine } from "./EventLine.tsx";
import { Mark } from "./Mark.tsx";
import type { MarkColor } from "./Mark.tsx";
import { RelativeTime } from "./RelativeTime.tsx";
import { Section } from "./Section.tsx";

import classes from "./ActivityLog.module.css";

/** What has happened to one thing, a line each, the latest last. `ActivityLogLine`s, or `li`s around them. */
export const ActivityLog = ({ children }: { children: ReactNode }) => (
  <ul role="list" className={classes.log}>
    {children}
  </ul>
);

type RecentActivityProps = {
  /** The latest last. */
  activity: ReadonlyArray<{
    id: string;
    icon: Icon;
    color?: MarkColor;
    /** The whole sentence. */
    text: string;
    /** In ms since the epoch. */
    at: number;
  }>;
};

/** The section of a thing's details with what has happened to it. Nothing at all when nothing has. */
export const RecentActivity = ({ activity }: RecentActivityProps) =>
  activity.length > 0 && (
    <Section title="Recent activity">
      <ActivityLog>
        {activity.map(({ id, icon, color, text, at }) => (
          <ActivityLogLine key={id} icon={icon} color={color} time={<RelativeTime at={at} />}>
            {text}
          </ActivityLogLine>
        ))}
      </ActivityLog>
    </Section>
  );

type ActivityLogLineProps = {
  icon: Icon;
  color?: MarkColor;
  /** How long ago, short. */
  time: ReactNode;
  /** The whole sentence. */
  children: string;
};

export const ActivityLogLine = ({ icon, color = "gray", time, children }: ActivityLogLineProps) => (
  <li>
    <EventLine mark={<Mark size="xs" color={color} icon={icon} />} title={children} time={time}>
      {children}
    </EventLine>
  </li>
);
