import { CheckCircleIcon, PlusCircleIcon, WrenchIcon } from "@phosphor-icons/react";

import type { FeedEvent } from "../../feed/parts/feed-events";

const DAY = 24 * 60;

/** The sketch of one issue, opened at this one. */
const getIssueHref = (number: number) => `/tools/issues/issues?issue=${number}`;

const EVENT = {
  actorName: null,
  detail: null,
  album: null,
};

const OPENED = {
  ...EVENT,
  icon: PlusCircleIcon,
  color: "indigo",
  sentence: "{actor} opened {target}",
  state: { label: "To do", tone: "neutral" },
} as const;

/** What issues and servicing add to the feed. That one has gone quiet is only in the bell. */
export const ISSUE_EVENTS: ReadonlyArray<FeedEvent> = [
  {
    ...OPENED,
    id: "opened-42",
    href: getIssueHref(42),
    actorName: "Casey Example",
    title: "Replace lift 2’s door sensor",
    minutesAgo: 3 * DAY,
  },
  {
    ...OPENED,
    id: "opened-46",
    href: getIssueHref(46),
    actorName: "Casey Example",
    title: "Replace the lights at the drop-off",
    minutesAgo: DAY + 30,
  },
  {
    ...EVENT,
    id: "overdue-43",
    href: getIssueHref(43),
    icon: WrenchIcon,
    color: "red",
    title: "Service the pool filter",
    sentence: "Nobody has recorded {target} as done",
    state: { label: "Overdue", tone: "danger" },
    minutesAgo: DAY + 200,
  },
  {
    ...EVENT,
    id: "done-36",
    href: getIssueHref(36),
    icon: CheckCircleIcon,
    color: "positive",
    actorName: "Testy Placeholder",
    title: "Repair the playground swing",
    sentence: "{actor} finished {target}",
    state: { label: "Done", tone: "positive" },
    minutesAgo: 2 * DAY + 20,
  },
];
