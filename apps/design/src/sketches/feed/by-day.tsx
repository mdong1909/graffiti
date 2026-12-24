import { splitByDay } from "@graffiti/shared/time/time.ts";
import { extractInitials } from "@graffiti/shared/utils/recipient-formatter.ts";
import { DayGroup } from "@graffiti/ui/DayGroup";
import { EventLine } from "@graffiti/ui/EventLine";
import { InlineReference } from "@graffiti/ui/InlineReference";
import { LineSentence } from "@graffiti/ui/lines/LineSentence";
import { Mark } from "@graffiti/ui/Mark";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { TablePages } from "@graffiti/ui/tables/TablePages";
import { useTablePages } from "@graffiti/ui/tables/useTablePages";
import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";
import { Avatar, Container, Stack, Title } from "@mantine/core";
import { FolderIcon, SignatureIcon } from "@phosphor-icons/react";

import type { SketchInfo } from "../sketch";

import classes from "./by-day.module.css";

export const sketch: SketchInfo = {
  title: "In the app",
  summary:
    "Who uploaded, sent and signed what, a line each under its day. A name opens the file or the contract.",
  tradeOff: "Nothing is hidden or narrowed, so a busy day is a long list.",
  status: "mirror",
  order: 1,
};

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

const EVENTS: ReadonlyArray<FeedEvent> = [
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

export const Sketch = () => {
  const now = useNow();
  const { timeZone } = useTimeClock();
  const pages = useTablePages(EVENTS.length);

  const events = EVENTS.slice((pages.page - 1) * pages.perPage, pages.page * pages.perPage).map(
    (event) => ({
      ...event,
      at: (now ?? 0) - event.minutesAgo * 60_000,
    }),
  );

  return (
    <Container size="sm" w="100%" py="xl">
      <Stack gap="lg">
        <Title order={1}>Feed</Title>
        <div>
          <ul className={classes.list}>
            {splitByDay(events, ({ at }) => at, timeZone).map(({ day, at, items }) => (
              <DayGroup key={day} at={at}>
                {items.map((event) => (
                  <li key={event.id} className={classes.row}>
                    <Line event={event} />
                  </li>
                ))}
              </DayGroup>
            ))}
          </ul>
          <TablePages {...pages} />
        </div>
      </Stack>
    </Container>
  );
};

const Line = ({ event }: { event: FeedEvent & { at: number } }) => {
  const { tool, actorName, title, sentence, detail, at } = event;
  const { icon: ToolIcon, color } = TOOLS[tool];

  return (
    <EventLine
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
            markColor={`var(--mantine-color-${color}-6)`}
            label={title}
          />
        }
      />
      {detail && `: “${detail}”`}
    </EventLine>
  );
};
