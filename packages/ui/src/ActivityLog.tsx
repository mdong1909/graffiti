import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { EventLine } from "./EventLine.tsx";
import { Mark } from "./Mark.tsx";
import type { MarkColor } from "./Mark.tsx";

import classes from "./ActivityLog.module.css";

/** What has happened to one thing, a line each, the latest last. `ActivityLogLine`s, or `li`s around them. */
export const ActivityLog = ({ children }: { children: ReactNode }) => (
  <ul role="list" className={classes.log}>
    {children}
  </ul>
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
