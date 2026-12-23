import { formatDate } from "@graffiti/shared/utils/format-date.ts";
import { Group, Stack, Table, Text, Tooltip } from "@mantine/core";
import { SuitcaseIcon, XIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { TableFrame } from "./TableFrame.tsx";

import classes from "./DayGrid.module.css";
import table from "./TableFrame.module.css";

/** One person's day. `detail` is the rest of it, "08:51 to 18:04", shown on hover and tap. */
export type DayMark =
  | {
      state: "present" | "absent" | "leave";
      detail: string;
    }
  | {
      state: "late";
      minutes: number;
      detail: string;
    };

type DayGridPerson = {
  id: string;
  name: string;
  /** One for each of the grid's days, in their order. Null is a day off. */
  marks: ReadonlyArray<DayMark | null>;
};

type DayGridProps = {
  label: string;
  /** Each as `YYYY-MM-DD`. */
  days: ReadonlyArray<string>;
  people: ReadonlyArray<DayGridPerson>;
};

/** Who came in on which day, with a key above it. A normal day is only a dot, so what's off stands out. */
export const DayGrid = ({ label, days, people }: DayGridProps) => (
  <Stack gap="md">
    <Group gap="md">
      <KeyItem label="On time">
        <Dot />
      </KeyItem>
      <KeyItem label="Day off">
        <DayOff />
      </KeyItem>
      <KeyItem label="Minutes late">
        <StateMark state="late">18</StateMark>
      </KeyItem>
      <KeyItem label="Absent">
        <StateMark state="absent">
          <XIcon size={16} weight="bold" />
        </StateMark>
      </KeyItem>
      <KeyItem label="On leave">
        <StateMark state="leave">
          <SuitcaseIcon size={16} weight="fill" />
        </StateMark>
      </KeyItem>
    </Group>

    <TableFrame label={label}>
      <Table.Thead>
        <Table.Tr>
          <Table.Th className={table.pinned}>Name</Table.Th>
          {days.map((day) => (
            <Table.Th key={day} className={classes.day} data-weekend={isWeekend(day) || undefined}>
              {formatDate(day, { weekday: "short", timeZone: "UTC" })}
              <br />
              {formatDate(day, { day: "numeric", timeZone: "UTC" })}
            </Table.Th>
          ))}
          <Table.Th className={table.number}>Late</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {people.map(({ id, name, marks }) => (
          <Table.Tr key={id}>
            <Table.Th scope="row" fw={500} className={table.pinned}>
              {name}
            </Table.Th>
            {days.map((day, index) => (
              <Table.Td
                key={day}
                className={classes.day}
                data-weekend={isWeekend(day) || undefined}
              >
                <DayCell mark={marks[index] ?? null} day={day} />
              </Table.Td>
            ))}
            <Table.Td className={table.number}>{formatMinutesLate(marks)}</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </TableFrame>
  </Stack>
);

const KeyItem = ({ label, children }: { label: string; children: ReactNode }) => (
  <Group gap={6} wrap="nowrap">
    {children}
    <Text size="sm">{label}</Text>
  </Group>
);

const DayCell = ({ mark, day }: { mark: DayMark | null; day: string }) => {
  if (!mark) {
    return <DayOff />;
  }

  const date = formatDate(day, {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const words = `${date}: ${mark.detail}`;

  return (
    <Tooltip label={words} events={{ hover: true, focus: true, touch: true }}>
      <span role="img" aria-label={mark.state === "late" ? `${words}, late` : words}>
        {mark.state === "present" && <Dot />}
        {mark.state === "late" && <StateMark state="late">{mark.minutes}</StateMark>}
        {mark.state === "absent" && (
          <StateMark state="absent">
            <XIcon size={16} weight="bold" />
          </StateMark>
        )}
        {mark.state === "leave" && (
          <StateMark state="leave">
            <SuitcaseIcon size={16} weight="fill" />
          </StateMark>
        )}
      </span>
    </Tooltip>
  );
};

const Dot = () => <span className={classes.dot} />;

const DayOff = () => (
  <Text span size="sm" c="dimmed" role="img" aria-label="Day off">
    –
  </Text>
);

type StateMarkProps = {
  state: "late" | "absent" | "leave";
  children: ReactNode;
};

const StateMark = ({ state, children }: StateMarkProps) => (
  <span className={classes.mark} data-state={state}>
    {children}
  </span>
);

const isWeekend = (day: string) => [0, 6].includes(new Date(day).getUTCDay());

const formatMinutesLate = (marks: ReadonlyArray<DayMark | null>) => {
  const minutes = marks.reduce(
    (total, mark) => total + (mark?.state === "late" ? mark.minutes : 0),
    0,
  );

  return minutes === 0 ? "–" : `${minutes} min`;
};
