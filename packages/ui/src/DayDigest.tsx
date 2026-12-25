import type { BadgeTone } from "@graffiti/shared/badgeTone.ts";
import { digestByDay } from "@graffiti/shared/lines/dayDigest.ts";
import type { DigestedEvent, DigestRow } from "@graffiti/shared/lines/dayDigest.ts";
import { lineText } from "@graffiti/shared/lines/lineSentence.ts";
import { UnstyledButton } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { CaretRightIcon } from "@phosphor-icons/react";
import { useId, useMemo, useState } from "react";

import { AppLink } from "./AppLink.tsx";
import { Badge } from "./Badge.tsx";
import { DayGroup } from "./DayGroup.tsx";
import { EventLine } from "./EventLine.tsx";
import { InlineReference } from "./InlineReference.tsx";
import { LineSentence } from "./lines/LineSentence.tsx";
import { ListRow } from "./ListRow.tsx";
import { LongList } from "./long-list/LongList.tsx";
import { Mark } from "./Mark.tsx";
import type { MarkColor } from "./Mark.tsx";
import { RelativeTime } from "./RelativeTime.tsx";
import { useRowPlace } from "./rowPlace.ts";
import { HeadingDay } from "./timePlace.ts";
import { useTimeClock } from "./TimeProvider.tsx";

import classes from "./DayDigest.module.css";

/** `routine`, from `DigestedEvent`, is how it counts with others like it, or null for one that gets a row. */
export type DigestEvent = DigestedEvent & {
  id: string;
  icon: Icon;
  color: MarkColor;
  /** Null when nobody in particular did it. */
  actorName: string | null;
  /** What it happened to. */
  title: string;
  /** With `{actor}` and `{target}` where who did it and what it was done to go (`lineSentence.ts`). */
  sentence: string;
  /** What someone typed, such as a reason, quoted under the sentence. */
  detail: string | null;
  /** Null when what it happened to can't be opened. */
  href: string | null;
  /** Where the thing stood once this had happened. */
  state: { label: string; tone: BadgeTone } | null;
};

type DayDigestProps = {
  label: string;
  /** The latest first. */
  events: ReadonlyArray<DigestEvent>;
  /** Loads the events before these; null once there are none. */
  loadMore: (() => Promise<void>) | null;
};

/**
 * What happened, a card for each day: a row for what matters, and one line that counts the routine and
 * opens to list it. Earlier events load as the end comes near.
 */
export const DayDigest = ({ label, events, loadMore }: DayDigestProps) => {
  const { timeZone } = useTimeClock();
  const hasEarlier = loadMore !== null;
  // Kept here because a long list forgets what's open in a row that's far away.
  const [openDays, setOpenDays] = useState<ReadonlyArray<string>>([]);

  const { days, rows, groups } = useMemo(() => {
    const digested = digestByDay(events, { timeZone, hasEarlier });

    return {
      days: digested,
      rows: digested.flatMap((day) => day.rows),
      groups: digested.map((day) => ({ id: day.id, rows: day.rows.length })),
    };
  }, [events, timeZone, hasEarlier]);

  return (
    <LongList
      label={label}
      rows={rows}
      rowKey={getRowKey}
      typicalHeight={58}
      bordered
      groups={groups}
      groupHeading={({ id }) => (
        <DayGroup at={days.find((day) => day.id === id)?.at ?? null} heading={2} />
      )}
      loadAfter={loadMore}
      placeholder={{ rows: 3, time: true }}
    >
      {(row) =>
        row.kind === "event" ? (
          <HeadingDay value={row.event.at}>
            <DigestEventRow event={row.event} />
          </HeadingDay>
        ) : (
          <RoutineRow
            summary={row.summary}
            events={row.events}
            isOpen={openDays.includes(row.day)}
            onToggle={() =>
              setOpenDays((open) =>
                open.includes(row.day) ? open.filter((day) => day !== row.day) : [...open, row.day],
              )
            }
          />
        )
      }
    </LongList>
  );
};

const DigestEventRow = ({ event }: { event: DigestEvent }) => {
  const { icon, color, title, sentence, actorName, detail, href, at, state } = event;

  return (
    <ListRow
      href={href ?? undefined}
      mark={<Mark icon={icon} color={color} />}
      title={title}
      summary={
        <LineSentence sentence={sentence} actor={<strong>{actorName}</strong>} target="it" />
      }
      extra={detail ? `“${detail}”` : undefined}
      hint={getEventText(event)}
      time={<RelativeTime at={at} />}
      status={
        state ? (
          <Badge tone={state.tone} size="xs">
            {state.label}
          </Badge>
        ) : undefined
      }
    />
  );
};

type RoutineRowProps = {
  summary: string;
  events: ReadonlyArray<DigestEvent>;
  isOpen: boolean;
  onToggle: () => void;
};

const RoutineRow = ({ summary, events, isOpen, onToggle }: RoutineRowProps) => {
  const id = useId();

  return (
    <li {...useRowPlace()}>
      <UnstyledButton
        className={classes.toggle}
        aria-expanded={isOpen}
        aria-controls={isOpen ? id : undefined}
        onClick={onToggle}
      >
        <CaretRightIcon size={12} weight="bold" className={classes.caret} />
        {summary}
      </UnstyledButton>

      {isOpen && (
        <ul id={id} className={classes.events}>
          {events.map((event) => (
            <li key={event.id}>
              <HeadingDay value={event.at}>
                <RoutineLine event={event} />
              </HeadingDay>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

const RoutineLine = ({ event }: { event: DigestEvent }) => {
  const { icon, color, title, sentence, actorName, detail, href, at } = event;

  return (
    <EventLine
      quiet
      mark={<Mark icon={icon} color={color} size="xs" />}
      time={<RelativeTime at={at} />}
      title={getEventText(event)}
    >
      <LineSentence
        sentence={sentence}
        actor={<strong>{actorName}</strong>}
        target={
          <InlineReference
            href={href ?? undefined}
            component={href === null ? undefined : AppLink}
            label={title}
          />
        }
      />
      {quote(detail)}
    </EventLine>
  );
};

const getRowKey = (row: DigestRow<DigestEvent>) =>
  row.kind === "event" ? row.event.id : `routine-${row.day}`;

const quote = (detail: string | null) => (detail ? `: “${detail}”` : "");

const getEventText = ({ sentence, actorName, title, detail }: DigestEvent) =>
  `${lineText(sentence, { actor: actorName ?? "", target: title })}${quote(detail)}`;
