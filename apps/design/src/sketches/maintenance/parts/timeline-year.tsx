import { GroupedTable } from "@graffiti/ui/tables/GroupedTable";
import { Group, Stack, Text, UnstyledButton } from "@mantine/core";

import { addMonths, formatMonth, getMonth } from "../../../estate/days";
import { TODAY } from "../../files/parts/filed-contracts";
import { EVENT_LOOKS } from "./estate-equipment";
import type { TimelineEvent } from "./estate-equipment";
import { EventMark } from "./event-rows";
import type { TimelineProps } from "./timeline-months";

import classes from "./maintenance.module.css";

const MONTHS = Array.from({ length: 12 }, (_, index) =>
  getMonth(addMonths(`${getMonth(TODAY)}-01`, index)),
);

/** The year as a chart: a row for each thing, a column for each month, and the day in the square. */
export const TimelineYear = ({ events, onOpen }: TimelineProps) => {
  return (
    <Stack gap="sm">
      <Group gap="md">
        {Object.values(EVENT_LOOKS).map(({ label, color }) => (
          <Group key={label} gap={6}>
            <span
              className={classes.swatch}
              style={{ background: `var(--mantine-color-${color}-light)` }}
            />
            <Text size="xs" c="dimmed">
              {label}
            </Text>
          </Group>
        ))}
      </Group>

      <GroupedTable
        label="The year"
        columns={[
          {
            key: "title",
            label: "",
            render: ({ title }) => (
              <Text size="sm" fw={500} truncate className={classes.series}>
                {title}
              </Text>
            ),
          },
          ...MONTHS.map((month) => ({
            key: month,
            label: formatMonth(month, "short"),
            render: ({ held }: Series) => (
              <Group gap={2} wrap="nowrap" mih={28}>
                {held
                  .filter(({ on }) => getMonth(on) === month)
                  .map((event) => (
                    <UnstyledButton
                      key={event.id}
                      aria-label={`Open ${event.title}`}
                      onClick={() => onOpen(event)}
                    >
                      <EventMark event={event} />
                    </UnstyledButton>
                  ))}
              </Group>
            ),
          })),
        ]}
        groups={[
          {
            name: "Servicing",
            rows: toSeries(events.filter(({ state }) => state !== "ends")),
          },
          {
            name: "Contracts and warranties",
            rows: toSeries(events.filter(({ state }) => state === "ends")),
          },
        ]}
      />
    </Stack>
  );
};

type Series = {
  id: string;
  title: string;
  held: ReadonlyArray<TimelineEvent>;
};

const toSeries = (events: ReadonlyArray<TimelineEvent>): Array<Series> =>
  [...Map.groupBy(events, ({ seriesId }) => seriesId)].map(([id, held]) => ({
    id,
    title: held[0]?.title ?? "",
    held,
  }));
