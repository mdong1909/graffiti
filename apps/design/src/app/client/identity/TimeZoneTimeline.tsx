import { useHydrated } from "@graffiti/client/useHydrated.ts";
import { parseWorkdayTimeZone } from "@graffiti/shared/people/timeZone.ts";
import type { TimeZone } from "@graffiti/shared/people/timeZone.ts";
import {
  hourLabel,
  timeRangeLabel,
  wallClock,
  weekdayLabel,
  zoneOffsetMinutes,
} from "@graffiti/shared/time/time.ts";
import type { Clock } from "@graffiti/shared/time/time.ts";
import { Placeholder, PlaceholderShape } from "@graffiti/ui/loading/Placeholder";
import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";
import { Anchor, Box, Button, Group, NativeSelect, Stack, Text, TextInput } from "@mantine/core";
import { Fragment, useState } from "react";
import type { CSSProperties, MouseEvent } from "react";
import type { ViewRef } from "react-fate";

import { WORKING_HOURS, instantFor } from "../../shared/timezone.ts";
import { dayOffLabel } from "./availability.ts";
import { ZoneLabel } from "./ZoneLabel.tsx";
import { ZonePeople } from "./ZonePeople.tsx";

import classes from "./TimeZoneTimeline.module.css";

/**
 * Where people are in their day: a row per time zone with its clock and a bar
 * across 24 hours, filled where that zone is in working hours (weekdays, 9 to 5), or saying it's
 * a day off there when none of them are. The
 * window is centered on a chosen moment, now by default. Pick a time, date and zone to jump
 * anywhere; hover to scrub and every clock follows; click to pin the hovered moment. A zone
 * can carry someone's busy blocks from their calendar, drawn over its bar.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * 60;
/** Working hours are found in 15-minute steps, which also handles half-hour zones. */
const STEP = 15;
const ROW_HEIGHT = 52;
const WEEKEND = new Set(["Sat", "Sun"]);
const { WORK_START, WORK_END } = WORKING_HOURS;

const TRACK = "color-mix(in srgb, var(--mantine-color-text) 7%, transparent)";
const WORKING = "color-mix(in srgb, var(--mantine-color-text) 55%, transparent)";
const BUSY = "var(--mantine-color-red-filled)";

/** Busy stretches as instants, and the window the calendar was read for. */
export type BusyTimes = {
  blocks: Array<{ start: number; end: number }>;
  from: number;
  until: number;
};

type Zone = TimeZone & { people: Array<ViewRef<"Person">>; busy?: BusyTimes };

/** Runs of consecutive steps, as `[from, to)` minutes into the window. */
function runs(steps: Array<number>): Array<[number, number]> {
  const result: Array<[number, number]> = [];
  for (const step of steps) {
    const last = result.at(-1);
    if (last && last[1] === step) {
      last[1] = step + STEP;
    } else {
      result.push([step, step + STEP]);
    }
  }
  return result;
}

const percent = (minutes: number) => `${(minutes / DAY) * 100}%`;
const tabular: CSSProperties = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };

/**
 * Six-hourly ticks in the viewer's time across the window; midnight shows the weekday. 6 AM and
 * 6 PM are `minor`, dropped where the axis is too narrow for every label.
 */
function axisTicks(
  windowStart: number,
  clock: Clock,
): Array<{ at: number; label: string; minor: boolean }> {
  const tick = new Date(windowStart);
  tick.setMinutes(0, 0, 0);
  if (tick.getTime() < windowStart) {
    tick.setTime(tick.getTime() + HOUR);
  }
  const ticks = [];
  for (; tick.getTime() < windowStart + DAY * MINUTE; tick.setTime(tick.getTime() + HOUR)) {
    if (tick.getHours() % 6 === 0) {
      ticks.push({
        at: (tick.getTime() - windowStart) / MINUTE,
        minor: tick.getHours() % 12 !== 0,
        label:
          tick.getHours() === 0
            ? `${weekdayLabel(tick.getTime(), clock)} ${tick.getDate()}`
            : hourLabel(tick.getTime(), clock),
      });
    }
  }
  return ticks;
}

/** A vertical line across a bar, meeting the next bar's: now, the picked moment, or the pointer. */
function Marker({
  offset,
  opacity,
  width = 2,
}: {
  offset: number;
  opacity: number;
  width?: number;
}) {
  return (
    <Box
      pos="absolute"
      top={0}
      bottom={0}
      left={percent(offset)}
      w={width}
      style={{
        background: "var(--mantine-color-text)",
        opacity,
        pointerEvents: "none",
      }}
    />
  );
}

/**
 * The zones to draw. With `withViewer`, a row for your own zone leads, its badge saying Your
 * time, unless someone is already on your clock, in which case their row stands in for it.
 */
function zoneRows(
  zones: Array<Zone>,
  withViewer: boolean,
  viewerZone: string,
  when: number,
): Array<Zone> {
  const viewerOffset = zoneOffsetMinutes(viewerZone, when);
  const shared = zones.some(
    (zone) => zone.iana && zoneOffsetMinutes(zone.iana, when) === viewerOffset,
  );
  if (!withViewer || shared) {
    return zones;
  }
  const own = parseWorkdayTimeZone(viewerZone, when);
  const you: Zone = {
    name: own?.name ?? viewerZone,
    offset: own?.offset ?? "",
    offsetMinutes: viewerOffset,
    iana: viewerZone,
    people: [],
  };
  return [you, ...zones];
}

function Timeline({
  zones: given,
  withViewer,
  compare,
  when,
}: {
  zones: Array<Zone>;
  withViewer: boolean;
  compare: boolean;
  when: number;
}) {
  const clock = useTimeClock();
  const viewerZone = clock.timeZone;
  const zones = zoneRows(given, withViewer, viewerZone, when);
  /** Whose wall clock the picker is in. */
  const [pickerZone, setPickerZone] = useState(viewerZone);
  /** The picked moment as typed, or `null` to follow now. */
  const [picked, setPicked] = useState<{ date: string; time: string } | null>(null);
  /** Whether the time picker is showing; it opens itself when a time is picked. */
  const [pickerOpen, setPickerOpen] = useState(false);
  /** The instant under the pointer, while scrubbing. */
  const [hover, setHover] = useState<number | null>(null);

  const selected = (picked && instantFor(picked.date, picked.time, pickerZone)) ?? when;
  const shown = hover ?? selected;
  const inputs = picked ?? wallClock(when, pickerZone);
  const windowStart = Math.floor((selected - 12 * HOUR) / (STEP * MINUTE)) * STEP * MINUTE;
  const offsetOf = (instant: number) => (instant - windowStart) / MINUTE;

  const rows = zones.flatMap((zone) => {
    if (!zone.iana) {
      return [];
    }
    const steps = [];
    for (let step = 0; step < DAY; step += STEP) {
      const clock = wallClock(windowStart + (step + STEP / 2) * MINUTE, zone.iana);
      if (!WEEKEND.has(clock.weekday) && clock.minutes >= WORK_START && clock.minutes < WORK_END) {
        steps.push(step);
      }
    }
    const busy = (zone.busy?.blocks ?? []).flatMap((block) => {
      const from = Math.max(offsetOf(block.start), 0);
      const to = Math.min(offsetOf(block.end), DAY);
      return to > from ? [{ from, to, start: block.start, end: block.end }] : [];
    });
    return [{ zone, iana: zone.iana, steps, working: runs(steps), busy }];
  });

  // Shade when the most zones are working at once.
  const counts = new Map<number, number>();
  for (const row of rows) {
    for (const step of row.steps) {
      counts.set(step, (counts.get(step) ?? 0) + 1);
    }
  }
  const most = Math.max(0, ...counts.values());
  const best = runs(
    [...counts]
      .flatMap(([step, count]) => (count === most && most > 1 ? [step] : []))
      .sort((a, b) => a - b),
  );

  const pinFrom = (instant: number) => setPicked(wallClock(instant, pickerZone));
  const instantAt = (event: MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const fraction = Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1);
    return windowStart + Math.round((fraction * DAY) / STEP) * STEP * MINUTE;
  };
  const changeZone = (iana: string) => {
    // Keep the same moment, shown in the new zone's wall clock.
    setPickerZone(iana);
    if (picked) {
      setPicked(wallClock(selected, iana));
    }
  };

  const zoneOptions = [
    { value: viewerZone, label: "your time" },
    ...rows
      .filter((row) => row.iana !== viewerZone)
      .map((row) => ({ value: row.iana, label: row.zone.name })),
  ];
  const nowOffset = offsetOf(when);
  const ticks = axisTicks(windowStart, clock);

  return (
    <Stack gap="md" className={classes.timeline}>
      {(pickerOpen || picked) && (
        <Group gap="xs" align="center">
          <TextInput
            type="time"
            size="xs"
            w={120}
            aria-label="Time"
            value={inputs.time}
            onChange={(event) => setPicked({ ...inputs, time: event.currentTarget.value })}
          />
          <TextInput
            type="date"
            size="xs"
            w={140}
            aria-label="Date"
            value={inputs.date}
            onChange={(event) => setPicked({ ...inputs, date: event.currentTarget.value })}
          />
          <Text size="sm" c="dimmed">
            in
          </Text>
          <NativeSelect
            size="xs"
            aria-label="Time zone"
            data={zoneOptions}
            value={pickerZone}
            onChange={(event) => changeZone(event.currentTarget.value)}
          />
          <Button
            size="xs"
            variant="subtle"
            color="gray"
            onClick={() => {
              setPicked(null);
              setPickerOpen(false);
            }}
          >
            Now
          </Button>
        </Group>
      )}

      <Box className={classes.grid}>
        <Box style={{ alignSelf: "end" }}>
          {!pickerOpen && !picked && (
            <Anchor
              component="button"
              type="button"
              size="xs"
              c="dimmed"
              onClick={() => setPickerOpen(true)}
            >
              Pick a time
            </Anchor>
          )}
        </Box>
        <Box pos="relative" h={18}>
          {ticks.map((tick) => (
            <Text
              key={tick.at}
              size="xs"
              c="dimmed"
              pos="absolute"
              left={percent(tick.at)}
              className={tick.minor ? classes.minorTick : undefined}
              style={{ ...tabular, transform: "translateX(-50%)" }}
            >
              {tick.label}
            </Text>
          ))}
        </Box>

        {/* Each zone's clock, then its bar, so a narrow column puts every bar under its own clock.
            The bars share one axis, and the lines and shading across them are drawn in each. */}
        {rows.map((row, index) => (
          <Fragment key={row.zone.name}>
            <Stack h={ROW_HEIGHT} justify="center" miw={0}>
              <ZoneLabel
                zone={{ ...row.zone, iana: row.iana }}
                at={shown}
                people={row.zone.people.length > 0 && <ZonePeople people={row.zone.people} />}
                compare={compare}
              />
            </Stack>
            <Box
              className={classes.bar}
              onMouseMove={(event) => setHover(instantAt(event))}
              onMouseLeave={() => setHover(null)}
              onClick={(event) => pinFrom(instantAt(event))}
            >
              {best.map(([from, to]) => (
                <Box
                  key={from}
                  className={classes.band}
                  data-first={index === 0 || undefined}
                  data-last={index === rows.length - 1 || undefined}
                  left={percent(from)}
                  w={percent(to - from)}
                />
              ))}
              {ticks.map((tick) => (
                <Box key={tick.at} className={classes.tick} left={percent(tick.at)} />
              ))}
              <Box
                pos="relative"
                h={10}
                w="100%"
                className="graffiti-round"
                style={{ background: TRACK, borderRadius: 999 }}
              >
                {row.working.map(([from, to]) => (
                  <Box
                    key={from}
                    pos="absolute"
                    top={0}
                    bottom={0}
                    left={percent(from)}
                    w={percent(to - from)}
                    className="graffiti-round"
                    style={{ background: WORKING, borderRadius: 999 }}
                  />
                ))}
                {row.busy.map((block) => (
                  <Box
                    key={block.start}
                    pos="absolute"
                    top={0}
                    bottom={0}
                    left={percent(block.from)}
                    w={percent(block.to - block.from)}
                    miw={3}
                    className="graffiti-round"
                    title={`Busy ${timeRangeLabel(block.start, block.end, clock)}`}
                    style={{ background: BUSY, borderRadius: 999 }}
                  />
                ))}
              </Box>
              {row.working.length === 0 && (
                <Text size="xs" className={classes.dayOff}>
                  {dayOffLabel(selected, { ...clock, timeZone: row.iana })}
                </Text>
              )}
              {nowOffset >= 0 && nowOffset <= DAY && (
                <Marker offset={nowOffset} opacity={picked ? 0.25 : 0.9} />
              )}
              {picked && <Marker offset={offsetOf(selected)} opacity={0.9} />}
              {hover !== null && <Marker offset={offsetOf(hover)} opacity={0.6} width={1} />}
            </Box>
          </Fragment>
        ))}
      </Box>
    </Stack>
  );
}

/**
 * The timeline's own grid with placeholders in it, so it takes the same height in a wide
 * column and in a narrow one, where each clock stacks above its bar.
 */
function TimelineSkeleton({ rows }: { rows: number }) {
  const each = Array.from({ length: rows }, (_, index) => index);
  return (
    // Its own placeholder wherever it's drawn, a page's preview or the server render.
    <Placeholder>
      <Box className={classes.timeline}>
        <Box className={classes.grid}>
          {/* Pick a time, then the axis. */}
          <Box h={22} />
          <Box h={18} />
          {each.map((index) => (
            <Fragment key={index}>
              <Stack h={ROW_HEIGHT} justify="center" miw={0}>
                <ZoneLabel zone={undefined} />
              </Stack>
              <Box className={classes.bar}>
                <PlaceholderShape width="100%" height={10} />
              </Box>
            </Fragment>
          ))}
        </Box>
      </Box>
    </Placeholder>
  );
}

/**
 * `withViewer` adds a row for your own time, for comparing with people who may not share
 * it, like one person on their profile. `compare={false}` drops how far each zone is from
 * you, for a timeline of your own. `zones` of `undefined` (not known yet, as in a page's
 * preview) draws `placeholder` rows of the timeline's own grid, so it holds its height.
 */
export function TimeZoneTimeline({
  zones,
  withViewer = false,
  compare = true,
  placeholder = 0,
}: {
  zones: Array<Zone> | undefined;
  withViewer?: boolean;
  compare?: boolean;
  /** How many zones it usually shows, drawn while `zones` isn't known. */
  placeholder?: number;
}) {
  // Its axis reads hours in the machine's own zone, so it draws in the browser only.
  const hydrated = useHydrated();
  const now = useNow();
  if (zones === undefined) {
    return <TimelineSkeleton rows={placeholder + (withViewer ? 1 : 0)} />;
  }
  if (!hydrated || now === null) {
    return (
      <TimelineSkeleton rows={zones.filter((zone) => zone.iana).length + (withViewer ? 1 : 0)} />
    );
  }
  return <Timeline zones={zones} withViewer={withViewer} compare={compare} when={now} />;
}
