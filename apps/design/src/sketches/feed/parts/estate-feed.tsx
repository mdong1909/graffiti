import { DayDigest } from "@graffiti/ui/DayDigest";
import type { DigestEvent } from "@graffiti/ui/DayDigest";
import { useNow } from "@graffiti/ui/TimeProvider";
import {
  CheckCircleIcon,
  FolderIcon,
  PaperPlaneTiltIcon,
  SignatureIcon,
  TrashIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";

const LOOKS = {
  completed: {
    icon: CheckCircleIcon,
    color: "positive",
    state: { label: "Completed", tone: "positive" },
    routine: null,
  },
  signed: {
    icon: SignatureIcon,
    color: "violet",
    state: { label: "Out for signing", tone: "info" },
    routine: null,
  },
  refused: {
    icon: XCircleIcon,
    color: "red",
    state: { label: "Refused", tone: "danger" },
    routine: null,
  },
  sent: {
    icon: PaperPlaneTiltIcon,
    color: "violet",
    state: { label: "Out for signing", tone: "info" },
    routine: null,
  },
  uploaded: {
    icon: FolderIcon,
    color: "orange",
    state: null,
    routine: { one: "file uploaded", many: "files uploaded" },
  },
  trashed: {
    icon: TrashIcon,
    color: "gray",
    state: null,
    routine: { one: "file moved to the trash", many: "files moved to the trash" },
  },
} satisfies Record<string, Pick<DigestEvent, "icon" | "color" | "state" | "routine">>;

/** What a sketch adds to the feed. */
export type ExtraEvent = Omit<DigestEvent, "at"> & { minutesAgo: number };

type FeedEvent = {
  id: number;
  look: keyof typeof LOOKS;
  /** Null when the app itself did it. */
  actorName: string | null;
  title: string;
  sentence: string;
  detail?: string;
  minutesAgo: number;
};

const DAY = 24 * 60;

const LATEST: ReadonlyArray<FeedEvent> = [
  {
    id: 8,
    look: "completed",
    actorName: null,
    title: "Housekeeping contract 2027",
    sentence: "Everyone has signed {target}",
    minutesAgo: 4,
  },
  {
    id: 7,
    look: "signed",
    actorName: "Casey Example",
    title: "Housekeeping contract 2027",
    sentence: "{actor} signed {target}",
    minutesAgo: 4,
  },
  {
    id: 6,
    look: "uploaded",
    actorName: "Namey McFakerson",
    title: "Lift inspection report",
    sentence: "{actor} uploaded {target}",
    minutesAgo: 35,
  },
  {
    id: 5,
    look: "refused",
    actorName: "Casey Example",
    title: "Landscaping contract",
    sentence: "{actor} refused to sign {target}",
    detail: "The price differs from the quote",
    minutesAgo: DAY,
  },
  {
    id: 4,
    look: "sent",
    actorName: "Namey McFakerson",
    title: "Housekeeping contract 2027",
    sentence: "{actor} sent {target} to 2 signers",
    minutesAgo: DAY + 80,
  },
  {
    id: 3,
    look: "trashed",
    actorName: "Namey McFakerson",
    title: "Old parking plan",
    sentence: "{actor} moved {target} to the trash",
    minutesAgo: 2 * DAY,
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

const EARLIER: ReadonlyArray<FeedEvent> = Array.from({ length: 80 }, (_, index) => ({
  id: -index,
  look: "uploaded",
  actorName: index % 3 === 0 ? "Pat Placeholder" : "Namey McFakerson",
  title: `Meeting notes ${80 - index}`,
  sentence: "{actor} uploaded {target}",
  minutesAgo: 3 * DAY + index * 400,
}));

const EVENTS = [...LATEST, ...EARLIER].map(({ id, look, detail = null, ...event }): ExtraEvent => ({
  ...event,
  ...LOOKS[look],
  id: String(id),
  detail,
  href: null,
}));

const NONE: ReadonlyArray<ExtraEvent> = [];

const PAGE_SIZE = 20;

type EstateFeedProps = {
  extra?: ReadonlyArray<ExtraEvent>;
  /** Only what this person did. */
  actorName?: string;
};

/** What happened, digested by day. Earlier events load as the end comes near. */
export const EstateFeed = ({ extra = NONE, actorName }: EstateFeedProps) => {
  const now = useNow();
  const [shown, setShown] = useState(PAGE_SIZE);

  const all = useMemo(
    () =>
      [...EVENTS, ...extra].filter(
        (event) => actorName === undefined || event.actorName === actorName,
      ),
    [extra, actorName],
  );

  const events = useMemo(
    () =>
      all
        .toSorted((a, b) => a.minutesAgo - b.minutesAgo)
        .slice(0, shown)
        .map(({ minutesAgo, ...event }) => ({
          ...event,
          at: (now ?? 0) - minutesAgo * 60_000,
        })),
    [all, now, shown],
  );

  const loadMore = useCallback(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 400);
    });
    setShown((count) => count + PAGE_SIZE);
  }, []);

  return (
    <DayDigest label="Activity" events={events} loadMore={shown < all.length ? loadMore : null} />
  );
};
