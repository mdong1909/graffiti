import {
  ChatCenteredTextIcon,
  CheckCircleIcon,
  MoonIcon,
  PlusCircleIcon,
  WrenchIcon,
} from "@phosphor-icons/react";

import type { ExtraEvent } from "../../feed/parts/estate-feed";

const DAY = 24 * 60;

/** The sketch of one issue, opened at this one. */
const getIssueHref = (number: number) => `/tools/issues/issue-ticket?issue=${number}`;

const EVENT = {
  actorName: null,
  detail: null,
  routine: null,
};

const QUIET = {
  ...EVENT,
  icon: MoonIcon,
  color: "yellow",
} as const;

const UPDATE = {
  ...EVENT,
  icon: ChatCenteredTextIcon,
  color: "indigo",
  sentence: "{actor} updated {target}",
  state: null,
} as const;

const OPENED = {
  ...EVENT,
  icon: PlusCircleIcon,
  color: "indigo",
  sentence: "{actor} opened {target}",
  state: { label: "To do", tone: "neutral" },
} as const;

/** What issues and servicing add to the feed. One that's still quiet comes back each week. */
export const ISSUE_EVENTS: ReadonlyArray<ExtraEvent> = [
  {
    ...QUIET,
    id: "quiet-31",
    href: getIssueHref(31),
    title: "Get the car park barrier to read season passes",
    sentence: "Nobody has updated {target} for 14 days",
    state: { label: "Gone quiet", tone: "warning" },
    minutesAgo: 90,
  },
  {
    ...UPDATE,
    id: "update-42",
    href: getIssueHref(42),
    actorName: "Casey Example",
    title: "Replace lift 2’s door sensor",
    detail: "Signed. Can they come before New Year?",
    minutesAgo: 150,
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
