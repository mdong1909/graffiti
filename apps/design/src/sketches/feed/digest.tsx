import { Badge } from "@graffiti/ui/Badge";
import { EventLine } from "@graffiti/ui/EventLine";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { Stack, UnstyledButton } from "@mantine/core";
import { CaretRightIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { PageColumn } from "../../components/page-column";
import { getEventKind } from "../../estate/event-kinds";
import { EventMark } from "../../estate/event-mark";
import { EventSentence, getEventText } from "../../estate/event-sentence";
import type { EstateEvent } from "../../estate/events";
import { EVENTS, NOW } from "../../estate/events";
import type { FeedDay } from "../../estate/feed";
import { formatTime, groupByDay, rollUpRoutine } from "../../estate/feed";
import type { SketchInfo } from "../sketch";

import classes from "./digest.module.css";

export const sketch: SketchInfo = {
  title: "Daily digest",
  summary: "What matters each day gets a row. Clock-ins, bids and filing fold into one line.",
  tradeOff: "The quickest to read, but someone has to decide which events count as routine.",
  status: "approved",
  order: 3,
};

export const Sketch = () => (
  <PageColumn title="Feed">
    <Sections>
      {groupByDay(EVENTS, NOW).map((day) => (
        <DigestDay key={day.key} day={day} />
      ))}
    </Sections>
  </PageColumn>
);

const DigestDay = ({ day }: { day: FeedDay }) => {
  const { notable, routine } = rollUpRoutine(day.events);
  const routineEvents = day.events.filter((event) => !notable.includes(event));

  return (
    <Section title={day.label} card>
      {notable.length > 0 && (
        <RowList>
          {notable.map((event) => (
            <NotableRow key={event.id} event={event} />
          ))}
        </RowList>
      )}

      {routine.length > 0 && <Routine summary={routine.join(", ")} events={routineEvents} />}
    </Section>
  );
};

const NotableRow = ({ event }: { event: EstateEvent }) => {
  const { state } = getEventKind(event.kind);

  return (
    <ListRow
      mark={<EventMark event={event} size="sm" />}
      title={event.thing.title}
      summary={<EventSentence event={event} isBrief />}
      time={formatTime(event.at)}
      status={
        <Badge tone={state.tone} size="xs">
          {state.label}
        </Badge>
      }
    />
  );
};

type RoutineProps = {
  summary: string;
  events: ReadonlyArray<EstateEvent>;
};

const Routine = ({ summary, events }: RoutineProps) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div>
      <UnstyledButton
        className={classes.toggle}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <CaretRightIcon size={12} weight="bold" className={classes.caret} />
        {summary}
      </UnstyledButton>

      {isOpen && (
        <Stack gap={8} className={classes.events}>
          {events.map((event) => (
            <EventLine
              key={event.id}
              mark={<EventMark event={event} size="xs" />}
              time={formatTime(event.at)}
              title={getEventText(event)}
            >
              <EventSentence event={event} />
            </EventLine>
          ))}
        </Stack>
      )}
    </div>
  );
};
