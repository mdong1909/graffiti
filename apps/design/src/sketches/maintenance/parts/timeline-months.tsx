import { Section } from "@graffiti/ui/Section";
import { Button, Stack } from "@mantine/core";
import { useState } from "react";

import { formatMonth, getMonth } from "../../../estate/days";
import type { TimelineEvent } from "./estate-equipment";
import { EventRows } from "./event-rows";

export type TimelineProps = {
  /** In order, from this month on. */
  events: ReadonlyArray<TimelineEvent>;
  onOpen: (event: TimelineEvent) => void;
};

const FIRST_MONTHS = 3;

/** What's overdue, then a list for each month. */
export const TimelineMonths = ({ events, onOpen }: TimelineProps) => {
  const [showsAll, setShowsAll] = useState(false);

  const overdue = events.filter(({ state }) => state === "overdue");
  const months = [
    ...Map.groupBy(
      events.filter(({ state }) => state !== "overdue" && state !== "done"),
      ({ on }) => getMonth(on),
    ),
  ];
  const shown = showsAll ? months : months.slice(0, FIRST_MONTHS);

  return (
    <Stack gap="lg">
      {overdue.length > 0 && (
        <Section title="Overdue">
          <EventRows events={overdue} onOpen={onOpen} />
        </Section>
      )}
      {shown.map(([month, held]) => (
        <Section key={month} id={month} title={formatMonth(month)}>
          <EventRows events={held} onOpen={onOpen} />
        </Section>
      ))}
      {!showsAll && months.length > FIRST_MONTHS && (
        <Button variant="default" mx="auto" onClick={() => setShowsAll(true)}>
          Show the rest of the year
        </Button>
      )}
    </Stack>
  );
};
