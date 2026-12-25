import { numberFormats } from "@graffiti/shared/format/format.js";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { CalendarDate } from "@graffiti/ui/CalendarDate";
import { FindBar } from "@graffiti/ui/FindBar";
import { ListRow } from "@graffiti/ui/ListRow";
import { LongGrid } from "@graffiti/ui/LongGrid";
import type { LongGridColumn } from "@graffiti/ui/LongGrid";
import { LongList } from "@graffiti/ui/LongList";
import type { LongListHandle } from "@graffiti/ui/LongList";
import { Mark } from "@graffiti/ui/Mark";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { useRowPlace } from "@graffiti/ui/rowPlace";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";
import { Button, Group, Paper, Stack, Text } from "@mantine/core";
import {
  ArrowBendUpRightIcon,
  ArrowDownIcon,
  DesktopIcon,
  EnvelopeSimpleIcon,
  HardDrivesIcon,
  PauseIcon,
  PlayIcon,
  PlugsConnectedIcon,
  SealCheckIcon,
  TextTIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";
import { DEMO_PROBLEMS, demoLoad, demoLogLine, demoRecord } from "./longListData.ts";
import type { DemoLogLine, DemoRecord, DemoRecordType } from "./longListData.ts";

import classes from "./LongLists.module.css";

const DAY = 24 * 60 * 60 * 1000;

/** How each kind of record looks. */
const RECORD_LOOKS: Record<DemoRecordType, { color: ToolColor; icon: Icon }> = {
  A: { color: "blue", icon: HardDrivesIcon },
  AAAA: { color: "indigo", icon: HardDrivesIcon },
  CNAME: { color: "violet", icon: ArrowBendUpRightIcon },
  TXT: { color: "teal", icon: TextTIcon },
  MX: { color: "orange", icon: EnvelopeSimpleIcon },
  SRV: { color: "pink", icon: PlugsConnectedIcon },
  CAA: { color: "green", icon: SealCheckIcon },
};

/** Numbers as the reader's region writes them. */
function useNumbers() {
  return numberFormats(useTimeClock().region);
}

/** Lists and grids of any length, at the sizes they were built for. */
export function LongLists() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Long lists"
        description="Lists and grids that draw only the rows near the screen, for more than about 200 rows or when no one knows how many there are."
        entries={["LongList", "LongGrid"]}
      />
      <Entry
        name="LongList"
        from="@graffiti/ui/LongList"
        purpose="A RowList of any length. Rows can be any height, and what you’re reading never moves while others load, change size, arrive, or go. It scrolls with whatever it’s in."
        props={[
          ["rows", "an array, or anything with a length that gives the row at an index"],
          ["rowKey", "the row’s ID, or its permalink’s, so an address that names a row finds it"],
          ["typicalHeight", "about how tall a row is; rowHeight when it’s known exactly"],
          ["loadBefore, loadAfter", "fate’s loaders for either end, or null when there’s no more"],
          ["follow", "end, for a list that’s read from its newest row"],
          [
            "groups, groupHeading",
            "headings that stay while their rows do; 0 rows is a closed one",
          ],
          ["divided", "false for plain lines, such as EventLines, with no hairlines between them"],
          ["rowText", "a row as text, to copy and find past the screen"],
        ]}
        insteadOf="a Show more button under a page of rows"
        wide
      >
        <Variant label="100,000 rows of mixed height, some opened, with find">
          <Records />
        </Variant>
        <Variant label="A million rows of one height">
          <MillionLines />
        </Variant>
        <Variant label="Growing at both ends, following the newest">
          <LiveLog />
        </Variant>
        <Variant label="Grouped, with one closed">
          <Devices />
        </Variant>
      </Entry>
      <Entry
        name="LongGrid"
        from="@graffiti/ui/LongGrid"
        purpose="Rows and columns of any number. Headings and pinned columns stay on screen. The arrow keys move between cells, Enter goes into one, and Escape comes back."
        props={[
          ["columns", "each with an id, a width, and whether it’s pinned to the start or the end"],
          ["heading, children", "draw a column’s heading and a cell"],
          ["maxHeight", "how tall it gets before it scrolls inside itself; the page otherwise"],
        ]}
        insteadOf="a table that scrolls thousands of rows"
        wide
      >
        <Variant label="10,000 services by 200 days">
          <Usage />
        </Variant>
      </Entry>
    </Stack>
  );
}

/** A box with a height, which its list scrolls in. */
function Pane({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Paper withBorder radius="lg" className={classes.pane} data-demo={label}>
      {children}
    </Paper>
  );
}

function Records() {
  const numbers = useNumbers();
  const rows = useMemo(() => Array.from({ length: 100_000 }, (_, index) => demoRecord(index)), []);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(["record-3"]));
  const list = useRef<LongListHandle>(null);
  const root = useRef<HTMLDivElement>(null);
  const now = useNow();
  const toggle = useCallback((id: string) => {
    setOpen((opened) => {
      const next = new Set(opened);
      if (!next.delete(id)) {
        next.add(id);
      }
      return next;
    });
  }, []);
  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Text size="xs" c="dimmed">
          {numbers.number(rows.length)} records. Click one to open it.
        </Text>
        <Button
          size="compact-xs"
          variant="default"
          onClick={() => list.current?.scrollTo("record-75000", "center")}
        >
          Go to record 75,000
        </Button>
      </Group>
      <FindBar root={root} list={list} placeholder="Find in 100,000 records" />
      <Pane label="mixed">
        <div ref={root}>
          <LongList
            ref={list}
            label="Records"
            rows={rows}
            rowKey={(record) => record.id}
            typicalHeight={56}
            rowText={(record) => `${record.type} ${record.name} ${record.value}`}
          >
            {(record) => (
              <RecordRow record={record} open={open.has(record.id)} now={now} onToggle={toggle} />
            )}
          </LongList>
        </div>
      </Pane>
    </Stack>
  );
}

function RecordRow({
  record,
  open,
  now,
  onToggle,
}: {
  record: DemoRecord;
  open: boolean;
  now: number | null;
  onToggle: (id: string) => void;
}) {
  return (
    <ListRow
      mark={
        <Mark
          color={RECORD_LOOKS[record.type].color}
          icon={RECORD_LOOKS[record.type].icon}
          label={record.type}
          size="sm"
        />
      }
      title={record.name}
      summary={record.type === "TXT" ? record.type : `${record.type} ${record.value}`}
      time={now === null ? undefined : <RelativeTime at={now - record.changed * DAY} />}
      onClick={() => onToggle(record.id)}
      detail={
        record.type === "TXT" || open ? (
          <Stack gap={6}>
            {record.type === "TXT" && <code className={classes.value}>{record.value}</code>}
            {open && (
              <Text size="sm" c="dimmed">
                {record.name} answers with this for 5 minutes at a time. Namey McFakerson set it up,
                and FAKE-1234 says why.
              </Text>
            )}
          </Stack>
        ) : undefined
      }
    />
  );
}

const MILLION = { length: 1_000_000, at: (index: number) => demoLogLine(index) };

function MillionLines() {
  return (
    <Pane label="fixed">
      <LongList label="A million log lines" rows={MILLION} rowKey={lineKey} rowHeight={28}>
        {(line) => <LogLine line={line} />}
      </LongList>
    </Pane>
  );
}

function lineKey(line: DemoLogLine): string {
  return line.id;
}

function LogLine({ line, tall = false }: { line: DemoLogLine; tall?: boolean }) {
  return (
    <li {...useRowPlace()} className={classes.line} data-tall={tall || undefined}>
      <StatusDot color={line.color} size={6} />
      <span className={classes.at}>{(line.at / 1000).toFixed(3)}s</span>
      <span className={classes.source}>{line.source}</span>
      <span className={classes.text}>{line.text}</span>
    </li>
  );
}

/** How many lines a page of history holds, and how many pages there are. */
const HISTORY_PAGE = 200;
const HISTORY_PAGES = 20;

function LiveLog() {
  const numbers = useNumbers();
  const [range, setRange] = useState({ from: 0, to: 400 });
  const [running, setRunning] = useState(false);
  const [following, setFollowing] = useState(true);
  const [leftAt, setLeftAt] = useState(0);
  const list = useRef<LongListHandle>(null);
  useEffect(() => {
    if (!running) {
      return undefined;
    }
    const timer = setInterval(() => setRange(({ from, to }) => ({ from, to: to + 3 })), 250);
    return () => clearInterval(timer);
  }, [running]);
  const rows = useMemo(
    () => Array.from({ length: range.to - range.from }, (_, at) => demoLogLine(range.from + at)),
    [range],
  );
  const loadBefore = useCallback(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 400);
    });
    setRange(({ from, to }) => ({ from: from - HISTORY_PAGE, to }));
  }, []);
  const missed = following ? 0 : range.to - leftAt;
  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Text size="xs" c="dimmed">
          {numbers.number(rows.length)} lines so far, with more above
        </Text>
        <Button
          size="compact-xs"
          variant="default"
          leftSection={running ? <PauseIcon size={12} /> : <PlayIcon size={12} />}
          onClick={() => setRunning(!running)}
        >
          {running ? "Pause" : "Start the log"}
        </Button>
      </Group>
      <div className={classes.live}>
        <Pane label="ends">
          <LongList
            ref={list}
            label="Live log"
            rows={rows}
            rowKey={lineKey}
            typicalHeight={28}
            follow="end"
            onFollowing={(next) => {
              setFollowing(next);
              setLeftAt(range.to);
            }}
            loadBefore={range.from > -HISTORY_PAGE * HISTORY_PAGES ? loadBefore : null}
            placeholder={{ rows: 5, row: <li className={classes.line}>…</li> }}
          >
            {(line) => <LogLine line={line} tall={line.color === "red"} />}
          </LongList>
        </Pane>
        {!following && (
          <Button
            className={classes.newest}
            size="compact-sm"
            leftSection={<ArrowDownIcon size={14} />}
            onClick={() => list.current?.toEnd()}
          >
            {missed > 0 ? numbers.count(missed, "new line") : "Newest"}
          </Button>
        )}
      </div>
    </Stack>
  );
}

const DEVICES_EACH = 4000;

function Devices() {
  const numbers = useNumbers();
  const [closed, setClosed] = useState<ReadonlySet<string>>(() => new Set(["client"]));
  const open = useMemo(() => DEMO_PROBLEMS.filter((problem) => !closed.has(problem.id)), [closed]);
  const groups = useMemo(
    () => DEMO_PROBLEMS.map(({ id }) => ({ id, rows: closed.has(id) ? 0 : DEVICES_EACH })),
    [closed],
  );
  const rows = useMemo(
    () => ({
      length: open.length * DEVICES_EACH,
      at: (index: number) => {
        const problem = open[Math.floor(index / DEVICES_EACH)];
        return problem === undefined
          ? undefined
          : { id: `${problem.id}-${index % DEVICES_EACH}`, number: index % DEVICES_EACH, problem };
      },
    }),
    [open],
  );
  return (
    <Pane label="groups">
      <LongList
        label="Devices by what’s wrong"
        rows={rows}
        rowKey={(device) => device.id}
        typicalHeight={56}
        groups={groups}
        groupHeading={(group) => {
          const problem = DEMO_PROBLEMS.find((each) => each.id === group.id);
          return problem === undefined ? null : (
            <button
              type="button"
              className={classes.group}
              aria-expanded={!closed.has(group.id)}
              onClick={() =>
                setClosed((now) => {
                  const next = new Set(now);
                  if (!next.delete(group.id)) {
                    next.add(group.id);
                  }
                  return next;
                })
              }
            >
              <StatusDot color={problem.color} />
              {problem.label}
              <Text span fz="xs" c="dimmed">
                {numbers.number(DEVICES_EACH)}
              </Text>
            </button>
          );
        }}
      >
        {(device) => (
          <ListRow
            mark={<Mark color={device.problem.color} icon={DesktopIcon} label="Device" size="sm" />}
            title={`example-laptop-${device.number + 1}`}
            summary={device.problem.label}
          />
        )}
      </LongList>
    </Pane>
  );
}

const SERVICES = { length: 10_000, at: (index: number) => ({ id: `service-${index + 1}`, index }) };

interface UsageColumn extends LongGridColumn {
  /** Which day it is, counting back from today; null for the service's name. */
  readonly day: number | null;
}

const USAGE_COLUMNS: ReadonlyArray<UsageColumn> = [
  { id: "service", width: 180, pinned: "start", day: null },
  ...Array.from({ length: 199 }, (_, day): UsageColumn => ({ id: `day-${day}`, width: 76, day })),
];

function Usage() {
  const now = useNow();
  const heading = (column: UsageColumn) =>
    column.day === null ? (
      "Service"
    ) : now === null ? null : (
      <CalendarDate at={now - column.day * DAY} />
    );
  return (
    <Paper withBorder radius="lg" style={{ overflow: "hidden" }} data-demo="grid">
      <LongGrid
        label="Requests by service and day"
        rows={SERVICES}
        rowKey={(service) => service.id}
        rowHeight={33}
        columns={USAGE_COLUMNS}
        maxHeight={420}
        heading={heading}
      >
        {(service, column) =>
          column.day === null ? (
            <Group gap={6} wrap="nowrap" h={32}>
              <HardDrivesIcon size={14} />
              example-{service.index + 1}
            </Group>
          ) : (
            <Load value={demoLoad(service.index, column.day)} />
          )
        }
      </LongGrid>
    </Paper>
  );
}

function Load({ value }: { value: number }) {
  return (
    <span
      className={classes.load}
      style={{ background: "var(--mantine-color-blue-6)", opacity: 0.15 + value * 0.85 }}
      title={`${Math.round(value * 100)}% of its busiest day`}
    />
  );
}
