import { Badge } from "@graffiti/ui/Badge";
import { EventLine } from "@graffiti/ui/EventLine";
import { ListRow } from "@graffiti/ui/ListRow";
import { RowList } from "@graffiti/ui/RowList";
import { Stack } from "@mantine/core";
import { useState } from "react";

import { PageColumn } from "../../components/page-column";
import { getEventKind } from "../../estate/event-kinds";
import { EventMark } from "../../estate/event-mark";
import { EventSentence, getEventText } from "../../estate/event-sentence";
import { EVENTS, NOW } from "../../estate/events";
import type { FeedThing } from "../../estate/feed";
import { formatWhen, groupByThing } from "../../estate/feed";
import type { SketchInfo } from "../sketch";

import classes from "./by-thing.module.css";

export const sketch: SketchInfo = {
  title: "By contract and tender",
  summary: "One row for each thing, saying where it stands now. Open it for its history.",
  tradeOff: "You see how each contract is going, but not the order of a whole day.",
  status: "draft",
  order: 2,
};

const THINGS = groupByThing(EVENTS);

export const Sketch = () => {
  const [openKey, setOpenKey] = useState<string | null>(THINGS[0]?.key ?? null);

  return (
    <PageColumn title="Feed">
      <RowList bordered>
        {THINGS.map((thing) => (
          <ThingRow
            key={thing.key}
            thing={thing}
            isOpen={thing.key === openKey}
            onToggle={() => setOpenKey(thing.key === openKey ? null : thing.key)}
          />
        ))}
      </RowList>
    </PageColumn>
  );
};

type ThingRowProps = {
  thing: FeedThing;
  isOpen: boolean;
  onToggle: () => void;
};

const ThingRow = ({ thing, isOpen, onToggle }: ThingRowProps) => {
  const [latest] = thing.events;
  const { state } = getEventKind(latest.kind);

  return (
    <ListRow
      onClick={onToggle}
      mark={<EventMark event={latest} size="sm" />}
      title={thing.title}
      summary={<EventSentence event={latest} isBrief />}
      time={formatWhen(latest.at, NOW)}
      status={
        <Badge tone={state.tone} size="xs">
          {state.label}
        </Badge>
      }
      detail={
        isOpen && (
          <Stack gap={8} className={classes.history}>
            {thing.events.map((event) => (
              <EventLine
                key={event.id}
                mark={<EventMark event={event} size="xs" />}
                time={formatWhen(event.at, NOW)}
                title={getEventText(event)}
              >
                <EventSentence event={event} isBrief />
              </EventLine>
            ))}
          </Stack>
        )
      }
    />
  );
};
