import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { Section } from "@graffiti/ui/Section";
import { Stack, UnstyledButton } from "@mantine/core";
import { CalendarCheckIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { addMonths, formatMonth, getMonth } from "../../../estate/days";
import { TODAY } from "../../files/parts/filed-contracts";
import { EVENT_LOOKS } from "./estate-equipment";
import { EventRows } from "./event-rows";
import type { TimelineProps } from "./timeline-months";

import classes from "./maintenance.module.css";

const MONTHS = Array.from({ length: 12 }, (_, index) =>
  getMonth(addMonths(`${getMonth(TODAY)}-01`, index)),
);

/** The year in a strip, a dot for each thing in a month, over what's overdue and the month that's picked. */
export const TimelineStrip = ({ events, onOpen }: TimelineProps) => {
  const [picked, setPicked] = useState(MONTHS[1] ?? "");

  const overdue = events.filter(({ state }) => state === "overdue");
  const held = events.filter(({ on, state }) => getMonth(on) === picked && state !== "overdue");

  return (
    <Stack gap="lg">
      <div className={classes.strip} role="group" aria-label="Month">
        {MONTHS.map((month) => (
          <UnstyledButton
            key={month}
            className={classes.month}
            aria-pressed={month === picked}
            data-picked={month === picked || undefined}
            onClick={() => setPicked(month)}
          >
            {formatMonth(month, "short")}
            <span className={classes.dots}>
              {events
                .filter(({ on }) => getMonth(on) === month)
                .map(({ id, state }) => (
                  <span
                    key={id}
                    className={classes.dot}
                    style={{ background: `var(--mantine-color-${EVENT_LOOKS[state].color}-5)` }}
                  />
                ))}
            </span>
          </UnstyledButton>
        ))}
      </div>

      {overdue.length > 0 && (
        <Section title="Overdue">
          <EventRows events={overdue} onOpen={onOpen} />
        </Section>
      )}
      <Section id="picked-month" title={formatMonth(picked)}>
        {held.length > 0 ? (
          <EventRows events={held} onOpen={onOpen} />
        ) : (
          <EmptyNote icon={CalendarCheckIcon} bordered>
            Nothing due this month
          </EmptyNote>
        )}
      </Section>
    </Stack>
  );
};
