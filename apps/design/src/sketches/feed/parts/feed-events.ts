import type { MarkColor } from "@graffiti/ui/Mark";
import type { PostThing } from "@graffiti/ui/posts/PostCard";
import type { Icon } from "@phosphor-icons/react";
import {
  CheckCircleIcon,
  FolderIcon,
  PaperPlaneTiltIcon,
  SignatureIcon,
  XCircleIcon,
} from "@phosphor-icons/react";

import { ISSUE_EVENTS } from "../../issues/parts/issue-events";

export type FeedEvent = {
  id: string;
  icon: Icon;
  color: MarkColor;
  /** Null when the app itself did it. */
  actorName: string | null;
  title: string;
  /** The issue a contract is followed as, which its post is about. */
  issue?: string;
  sentence: string;
  detail: string | null;
  href: string | null;
  state: PostThing["state"];
  /** What several of them are called, for ones that share a post by who did them. */
  album: string | null;
  /** The same for files uploaded together, which share a post. */
  batch?: string;
  minutesAgo: number;
};

const LOOKS = {
  completed: {
    icon: CheckCircleIcon,
    color: "positive",
    state: { label: "Done", tone: "positive" },
    album: null,
  },
  signed: {
    icon: SignatureIcon,
    color: "violet",
    state: { label: "In progress", tone: "info" },
    album: null,
  },
  refused: {
    icon: XCircleIcon,
    color: "red",
    state: { label: "Done", tone: "positive" },
    album: null,
  },
  sent: {
    icon: PaperPlaneTiltIcon,
    color: "violet",
    // How its issue stands now: everyone signed the day after.
    state: { label: "Done", tone: "positive" },
    album: null,
  },
  uploaded: {
    icon: FolderIcon,
    color: "orange",
    state: null,
    album: "files",
  },
} satisfies Record<string, Pick<FeedEvent, "icon" | "color" | "state" | "album">>;

type SampleEvent = {
  id: number;
  look: keyof typeof LOOKS;
  /** Null when the app itself did it. */
  actorName: string | null;
  title: string;
  issue?: string;
  sentence: string;
  detail?: string;
  batch?: string;
  minutesAgo: number;
};

const DAY = 24 * 60;

const LATEST: ReadonlyArray<SampleEvent> = [
  {
    id: 8,
    look: "completed",
    actorName: null,
    title: "Housekeeping contract 2027",
    issue: "Get Housekeeping contract 2027 signed",
    sentence: "Everyone has signed {target}",
    minutesAgo: 4,
  },
  {
    id: 7,
    look: "signed",
    actorName: "Casey Example",
    title: "Housekeeping contract 2027",
    issue: "Get Housekeeping contract 2027 signed",
    sentence: "{actor} signed {target}",
    minutesAgo: 4,
  },
  {
    id: 6,
    look: "uploaded",
    actorName: "Namey McFakerson",
    title: "Lift inspection report",
    sentence: "{actor} uploaded {target}",
    batch: "reports",
    minutesAgo: 35,
  },
  {
    id: 10,
    look: "uploaded",
    actorName: "Namey McFakerson",
    title: "Pest control contract",
    sentence: "{actor} uploaded {target}",
    batch: "reports",
    minutesAgo: 35,
  },
  {
    id: 9,
    look: "uploaded",
    actorName: "Namey McFakerson",
    title: "Roof waterproofing, Block C",
    sentence: "{actor} uploaded {target}",
    batch: "reports",
    minutesAgo: 35,
  },
  {
    id: 5,
    look: "refused",
    actorName: "Casey Example",
    title: "Landscaping contract",
    issue: "Get Landscaping contract signed",
    sentence: "{actor} refused to sign {target}",
    detail: "The price differs from the quote",
    minutesAgo: DAY,
  },
  {
    id: 4,
    look: "sent",
    actorName: "Namey McFakerson",
    title: "Housekeeping contract 2027",
    issue: "Get Housekeeping contract 2027 signed",
    sentence: "{actor} sent {target} to 2 signers",
    minutesAgo: DAY + 80,
  },
  {
    id: 2,
    look: "uploaded",
    actorName: "Pat Placeholder",
    title: "Landscaping contract",
    sentence: "{actor} uploaded {target}",
    minutesAgo: 2 * DAY + 45,
  },
];

const EARLIER: ReadonlyArray<SampleEvent> = Array.from({ length: 80 }, (_, index) => ({
  id: -index,
  look: "uploaded",
  actorName: Math.floor(index / 4) % 3 === 0 ? "Pat Placeholder" : "Namey McFakerson",
  title: `Meeting notes ${80 - index}`,
  sentence: "{actor} uploaded {target}",
  batch: `notes-${Math.floor(index / 4)}`,
  minutesAgo: 3 * DAY + Math.floor(index / 4) * 1600,
}));

const EVENTS = [...LATEST, ...EARLIER].map(({ id, look, detail = null, ...event }): FeedEvent => ({
  ...event,
  ...LOOKS[look],
  id: String(id),
  detail,
  href: null,
}));

/** What happened on the made-up estate, the latest first. */
export const FEED_EVENTS = [...EVENTS, ...ISSUE_EVENTS].toSorted(
  (a, b) => a.minutesAgo - b.minutesAgo,
);
