import { lineText, withoutActor } from "@graffiti/shared/lines/lineSentence.ts";
import { tintText } from "@graffiti/shared/theme/color.ts";
import { splitByDay } from "@graffiti/shared/time/time.ts";
import type { Icon } from "@phosphor-icons/react";
import { useMemo } from "react";

import { AppLink } from "./AppLink.tsx";
import { DayGroup } from "./DayGroup.tsx";
import { EventLine } from "./EventLine.tsx";
import { InlineReference } from "./InlineReference.tsx";
import { LineSentence } from "./lines/LineSentence.tsx";
import { LongList } from "./long-list/LongList.tsx";
import type { MarkColor } from "./Mark.tsx";
import { RelativeTime } from "./RelativeTime.tsx";
import { useRowPlace } from "./rowPlace.ts";
import { HeadingDay } from "./timePlace.ts";
import { useTimeClock } from "./TimeProvider.tsx";

import classes from "./PersonLog.module.css";

export type PersonLogEvent = {
  id: string;
  /** In ms since the epoch. */
  at: number;
  icon: Icon;
  color: MarkColor;
  /** What they did it to. */
  title: string;
  /** With `{actor}` and `{target}` where who did it and what it was done to go (`lineSentence.ts`). */
  sentence: string;
  /** What they typed, such as a reason, quoted after the sentence. */
  detail: string | null;
  /** Null when what they did it to can't be opened. */
  href: string | null;
};

type PersonLogProps = {
  label: string;
  /** Everything one person did, the latest first. */
  events: ReadonlyArray<PersonLogEvent>;
  /** Loads the events before these; null once there are none. */
  loadMore: (() => Promise<void>) | null;
};

type LogRow =
  | { kind: "day"; id: string; at: number }
  /** `day` is any moment in the day whose label it's under, or null in a log without them. */
  | { kind: "event"; id: string; event: PersonLogEvent; day: number | null };

/** Logs shorter than this read fine from their times alone, with no day labels. */
const DAY_LABELS_FROM = 7;

/**
 * Everything one person did, in one card: a line for each thing, what they did it to in bold behind its
 * colored icon, and how long ago. Nothing is folded or counted, and no line names them. A long log whose
 * days hold a few lines each labels the days. Earlier events load as the end comes near.
 */
export const PersonLog = ({ label, events, loadMore }: PersonLogProps) => {
  const { timeZone } = useTimeClock();
  const rows = useMemo(() => listRows(events, timeZone), [events, timeZone]);

  return (
    <LongList
      label={label}
      rows={rows}
      rowKey={getKey}
      typicalHeight={30}
      bordered
      divided={false}
      loadAfter={loadMore}
      placeholder={{ rows: 3, time: true }}
    >
      {(row) => (row.kind === "day" ? <DayRow at={row.at} /> : <PersonLogLine {...row} />)}
    </LongList>
  );
};

const listRows = (events: ReadonlyArray<PersonLogEvent>, timeZone: string): Array<LogRow> => {
  const days = splitByDay(events, ({ at }) => at, timeZone);
  // One day throughout says nothing the times don't, and a label over nearly every line is noise.
  const labelled =
    events.length >= DAY_LABELS_FROM && days.length > 1 && days.length * 2 <= events.length;

  return days.flatMap(({ day, at, items }) => [
    ...(labelled && at !== null ? [{ kind: "day" as const, id: `day-${day}`, at }] : []),
    ...items.map((event) => ({
      kind: "event" as const,
      id: event.id,
      event,
      day: labelled ? at : null,
    })),
  ]);
};

const DayRow = ({ at }: { at: number }) => (
  <li {...useRowPlace()} className={classes.day}>
    <DayGroup at={at} heading={3} />
  </li>
);

const PersonLogLine = ({ event, day }: { event: PersonLogEvent; day: number | null }) => {
  const { icon: EventIcon, color, title, detail, href, at } = event;
  const sentence = withoutActor(event.sentence);
  const quote = detail ? `: “${detail}”` : "";

  return (
    <li {...useRowPlace()}>
      <HeadingDay value={day}>
        <EventLine
          quiet
          time={<RelativeTime at={at} />}
          title={`${lineText(sentence, { target: title })}${quote}`}
        >
          <LineSentence
            sentence={sentence}
            target={
              <InlineReference
                href={href ?? undefined}
                component={href === null ? undefined : AppLink}
                mark={<EventIcon weight="bold" />}
                markColor={tintText(color)}
                label={title}
              />
            }
          />
          {quote}
        </EventLine>
      </HeadingDay>
    </li>
  );
};

const getKey = ({ id }: LogRow) => id;
