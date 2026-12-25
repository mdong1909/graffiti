import { lineText, withoutActor } from "@graffiti/shared/lines/lineSentence.ts";
import { splitByDay } from "@graffiti/shared/time/time.ts";
import { useMemo } from "react";

import { AppLink } from "./AppLink.tsx";
import { ClockTime } from "./ClockTime.tsx";
import type { DigestEvent } from "./DayDigest.tsx";
import { DayGroup } from "./DayGroup.tsx";
import { EventLine } from "./EventLine.tsx";
import { InlineReference } from "./InlineReference.tsx";
import { LineSentence } from "./lines/LineSentence.tsx";
import { LongList } from "./long-list/LongList.tsx";
import { Mark } from "./Mark.tsx";
import { useRowPlace } from "./rowPlace.ts";
import { useTimeClock } from "./TimeProvider.tsx";

import classes from "./PersonLog.module.css";

export type PersonLogEvent = Pick<
  DigestEvent,
  "id" | "at" | "icon" | "color" | "title" | "sentence" | "detail" | "href"
>;

type PersonLogProps = {
  label: string;
  /** Everything one person did, the latest first. */
  events: ReadonlyArray<PersonLogEvent>;
  /** Loads the events before these; null once there are none. */
  loadMore: (() => Promise<void>) | null;
};

/**
 * Everything one person did, a card for each day and a line for each thing with its time of day. Nothing is
 * folded or counted, and no line names them. Earlier events load as the end comes near.
 */
export const PersonLog = ({ label, events, loadMore }: PersonLogProps) => {
  const { timeZone } = useTimeClock();

  const days = useMemo(() => splitByDay(events, ({ at }) => at, timeZone), [events, timeZone]);
  const groups = useMemo(
    () => days.map(({ day, items }) => ({ id: String(day), rows: items.length })),
    [days],
  );

  return (
    <LongList
      label={label}
      rows={events}
      rowKey={getKey}
      typicalHeight={41}
      bordered
      groups={groups}
      groupHeading={({ id }) => (
        <DayGroup at={days.find(({ day }) => String(day) === id)?.at ?? null} heading={3} />
      )}
      loadAfter={loadMore}
      placeholder={{ rows: 3, time: true }}
    >
      {(event) => <PersonLogLine event={event} />}
    </LongList>
  );
};

const PersonLogLine = ({ event }: { event: PersonLogEvent }) => {
  const { icon, color, title, detail, href, at } = event;
  const sentence = withoutActor(event.sentence);
  const quote = detail ? `: “${detail}”` : "";

  return (
    <li {...useRowPlace()} className={classes.line}>
      <EventLine
        mark={<Mark icon={icon} color={color} size="xs" />}
        time={<ClockTime at={at} timeOnly />}
        title={`${lineText(sentence, { target: title })}${quote}`}
      >
        <LineSentence
          sentence={sentence}
          target={
            <InlineReference
              href={href ?? undefined}
              component={href === null ? undefined : AppLink}
              label={title}
            />
          }
        />
        {quote}
      </EventLine>
    </li>
  );
};

const getKey = ({ id }: PersonLogEvent) => id;
