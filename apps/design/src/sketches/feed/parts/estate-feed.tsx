import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import { splitByDay } from "@graffiti/shared/time/time.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { DayGroup } from "@graffiti/ui/DayGroup";
import { EventLine, EventLinePlaceholder } from "@graffiti/ui/EventLine";
import { InlineReference } from "@graffiti/ui/InlineReference";
import { LineSentence } from "@graffiti/ui/lines/LineSentence";
import { LongList } from "@graffiti/ui/LongList";
import { Mark } from "@graffiti/ui/Mark";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { useRowPlace } from "@graffiti/ui/rowPlace";
import { HeadingDay } from "@graffiti/ui/timePlace";
import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";
import { Avatar } from "@mantine/core";
import { FolderIcon, SignatureIcon } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactNode } from "react";

const TOOLS = {
  esignature: { icon: SignatureIcon, color: "violet" },
  files: { icon: FolderIcon, color: "orange" },
} as const;

type FeedEvent = {
  id: number;
  tool: keyof typeof TOOLS;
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
    tool: "esignature",
    actorName: null,
    title: "Housekeeping contract 2027",
    sentence: "Everyone has signed {target}",
    minutesAgo: 4,
  },
  {
    id: 7,
    tool: "esignature",
    actorName: "Casey Example",
    title: "Housekeeping contract 2027",
    sentence: "{actor} signed {target}",
    minutesAgo: 4,
  },
  {
    id: 6,
    tool: "files",
    actorName: "Namey McFakerson",
    title: "Lift inspection report",
    sentence: "{actor} uploaded {target}",
    minutesAgo: 35,
  },
  {
    id: 5,
    tool: "esignature",
    actorName: "Casey Example",
    title: "Landscaping contract",
    sentence: "{actor} refused to sign {target}",
    detail: "The price differs from the quote",
    minutesAgo: DAY,
  },
  {
    id: 4,
    tool: "esignature",
    actorName: "Namey McFakerson",
    title: "Housekeeping contract 2027",
    sentence: "{actor} sent {target} to 2 signers",
    minutesAgo: DAY + 80,
  },
  {
    id: 3,
    tool: "files",
    actorName: "Namey McFakerson",
    title: "Old parking plan",
    sentence: "{actor} moved {target} to the trash",
    minutesAgo: 2 * DAY,
  },
  {
    id: 2,
    tool: "files",
    actorName: "Pat Placeholder",
    title: "Landscaping contract",
    sentence: "{actor} uploaded {target}",
    minutesAgo: 2 * DAY + 45,
  },
];

const EARLIER: ReadonlyArray<FeedEvent> = Array.from({ length: 80 }, (_, index) => ({
  id: -index,
  tool: "files",
  actorName: index % 3 === 0 ? "Pat Placeholder" : "Namey McFakerson",
  title: `Meeting notes ${80 - index}`,
  sentence: "{actor} uploaded {target}",
  minutesAgo: 3 * DAY + index * 400,
}));

const EVENTS = [...LATEST, ...EARLIER];

const PAGE_SIZE = 20;

/** What happened, a line each, in a card for each day. Earlier events load as the end comes near. */
export const EstateFeed = () => {
  const now = useNow();
  const { timeZone } = useTimeClock();
  const [shown, setShown] = useState(PAGE_SIZE);

  const events = useMemo(
    () =>
      EVENTS.slice(0, shown).map((event) => ({
        ...event,
        at: (now ?? 0) - event.minutesAgo * 60_000,
      })),
    [now, shown],
  );

  const days = useMemo(
    () =>
      splitByDay(events, ({ at }) => at, timeZone).map(({ day, at, items }) => ({
        id: day ?? "",
        rows: items.length,
        at,
      })),
    [events, timeZone],
  );

  const loadMore = useCallback(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 400);
    });
    setShown((count) => count + PAGE_SIZE);
  }, []);

  return (
    <LongList
      label="Activity"
      rows={events}
      rowKey={({ id }) => String(id)}
      typicalHeight={30}
      bordered
      divided={false}
      groups={days}
      groupHeading={({ id }) => (
        <DayGroup at={days.find((day) => day.id === id)?.at ?? null} heading={2} />
      )}
      loadAfter={shown < EVENTS.length ? loadMore : null}
      placeholder={{
        rows: 3,
        row: (
          <li>
            <EventLinePlaceholder />
          </li>
        ),
      }}
    >
      {(event) => (
        <Row>
          <HeadingDay value={event.at}>
            <Line event={event} />
          </HeadingDay>
        </Row>
      )}
    </LongList>
  );
};

const Row = ({ children }: { children: ReactNode }) => <li {...useRowPlace()}>{children}</li>;

const Line = ({ event }: { event: FeedEvent & { at: number } }) => {
  const { tool, actorName, title, sentence, detail, at } = event;
  const { icon: ToolIcon, color } = TOOLS[tool];

  return (
    <EventLine
      quiet
      mark={
        actorName === null ? (
          <Mark icon={ToolIcon} color={color} size="xs" />
        ) : (
          <Avatar size={20} alt="">
            {extractInitials(actorName)}
          </Avatar>
        )
      }
      time={<RelativeTime at={at} />}
    >
      <LineSentence
        sentence={sentence}
        actor={<strong>{actorName}</strong>}
        target={
          <InlineReference
            mark={<ToolIcon weight="bold" />}
            markColor="var(--tool-color)"
            style={toolColorVars(color)}
            label={title}
          />
        }
      />
      {detail && `: “${detail}”`}
    </EventLine>
  );
};
