import { usePhone } from "@graffiti/client/phone.ts";
import { listDatesSpan } from "@graffiti/shared/listDates.ts";
import type { ListDateRange, ListWindow } from "@graffiti/shared/listDates.ts";
import {
  momentRangeLabel,
  momentText,
  parseMoment,
  zoneCityLabel,
} from "@graffiti/shared/time/momentRange.ts";
import type { MomentRange } from "@graffiti/shared/time/momentRange.ts";
import {
  calendarDayAt,
  dateLabel,
  dayRangeLabel,
  durationSentence,
  wallClock,
} from "@graffiti/shared/time/time.ts";
import type { Clock } from "@graffiti/shared/time/time.ts";
import {
  ActionIcon,
  Box,
  Button,
  Group,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  TextInput,
  Tooltip,
  UnstyledButton,
} from "@mantine/core";
import {
  ArrowsLeftRightIcon,
  CalendarBlankIcon,
  CaretDownIcon,
  GlobeHemisphereWestIcon,
  LockSimpleIcon,
  WarningIcon,
  XIcon,
} from "@phosphor-icons/react";
import { fbs } from "fbtee";
import { useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { DayRangeMonth } from "./DayRangeMonth.tsx";
import { PopoverPanel } from "./PopoverPanel.tsx";
import { useNow, useTimeClock } from "./TimeProvider.tsx";
import { inWindowOrder, listWindowSentence } from "./TimeWindow.tsx";

import classes from "./TimeRangePicker.module.css";

const DAY = 24 * 60 * 60_000;

/** How far back there's anything to show, and who decides. */
export interface TimeRangeKept {
  /** How many days are kept. Anything older is locked. */
  days: number;
  /** Who keeps them, under the windows: "Spyglass keeps requests for 30 days." */
  note?: ReactNode | undefined;
  /** How much there was over all of it, in even steps from the oldest, drawn behind the range. */
  counts?: ReadonlyArray<number> | undefined;
}

/**
 * What's picked: a window, which moves with the clock, or an exact range, which doesn't. `exact`
 * says whether that's two days or two times.
 */
export type TimeRangePicked<T extends ListWindow> =
  | {
      exact: "days";
      value: NoInfer<T> | ListDateRange;
      onChange: (value: NoInfer<T> | ListDateRange) => void;
    }
  | {
      exact: "times";
      value: NoInfer<T> | MomentRange;
      onChange: (value: NoInfer<T> | MomentRange) => void;
    };

export type TimeRangePickerProps<T extends ListWindow> = TimeRangePicked<T> & {
  /** Every window the page takes, all listed in the panel. */
  presets: ReadonlyArray<T>;
  /** The few of them on the switch; all of them without it. */
  quick?: ReadonlyArray<NoInfer<T>> | undefined;
  /** The window the page opens on, which an exact range's × goes back to. */
  initial: NoInfer<T>;
  /** For data that's only kept so long. */
  kept?: TimeRangeKept | undefined;
  /** The window asked for, while the page shows something shorter: it stays outlined. */
  asked?: NoInfer<T> | undefined;
  /** Offers to compare the range with the one before it, for a page that draws both. */
  compare?: { on: boolean; onChange: (on: boolean) => void } | undefined;
};

/**
 * The time a page covers: the switch of windows every list has (`TimeWindow`), with one more
 * segment that holds an exact range and opens the panel to pick one. The panel has the windows, a
 * month to pick days from, and, for `exact: "times"`, both ends as fields that take typed times and
 * pasted timestamps, in the reader's time zone or UTC. An exact range reads in the control, with an
 * × that goes back to the window the page opens on. On a phone it's one button with the range's
 * words, and the panel is a sheet.
 *
 * A list with other filters passes the same props as `ListFilters`' `dates`, which draws this.
 *
 * ```tsx
 * <TimeRangePicker
 *   presets={["1h", "6h", "1d", "7d", "30d"]}
 *   quick={["1h", "6h", "1d"]}
 *   initial="1d"
 *   exact="times"
 *   value={range}
 *   onChange={setRange}
 *   kept={{ days: 30, note: <>Spyglass keeps requests for 30 days.</> }}
 * />
 * ```
 */
export function TimeRangePicker<T extends ListWindow>(
  props: TimeRangePickerProps<T>,
): ReactElement {
  const { presets, quick = presets, initial, value, onChange, asked, compare } = props;
  const phone = usePhone() === true;
  const [opened, setOpened] = useState(false);
  const zone = useZoneSwitch();
  const label = useTimeRangeLabel(value, zone.clock);
  const onSwitch = typeof value === "string" && quick.includes(value);
  const windows = inWindowOrder(quick);
  const name = fbs("Time range", "Names the control for how far back a page or a list goes");
  const goBack = backTo(initial);
  return (
    <span className={classes.control} role="group" aria-label={name}>
      {windows.map((window) => (
        <UnstyledButton
          key={window}
          className={`${classes.segment} ${classes.window}`}
          data-lit={value === window || undefined}
          data-asked={asked === window || undefined}
          aria-pressed={value === window}
          onClick={() => onChange(window)}
        >
          {window === "any" ? listWindowSentence(window) : window}
        </UnstyledButton>
      ))}
      <span className={classes.exact} data-lit={!onSwitch || undefined}>
        <PopoverPanel
          label={name}
          title={phone ? name : undefined}
          opened={opened}
          onChange={setOpened}
          position="bottom-end"
          width={props.exact === "days" ? 470 : 560}
          trapFocus
          target={
            <UnstyledButton
              className={classes.segment}
              aria-label={
                onSwitch && !phone
                  ? fbs(
                      "Pick an exact range",
                      "Button at the end of a page's time windows that opens a panel to pick days or times",
                    )
                  : label
              }
              onClick={() => setOpened(!opened)}
            >
              {asked === undefined ? (
                <CalendarBlankIcon size={16} />
              ) : (
                <WarningIcon size={16} weight="fill" className={classes.shortened} />
              )}
              <span className={classes.words} data-window={onSwitch || undefined}>
                {label}
                {zone.utc && typeof value !== "string" && <span className={classes.zone}>UTC</span>}
              </span>
              {compare?.on && <span className={classes.dashes} />}
              {typeof value === "string" && <CaretDownIcon size={12} />}
            </UnstyledButton>
          }
        >
          <div className={phone ? classes.sheet : undefined}>
            <TimeRangeParts {...props} zone={zone} phone={phone} onDone={() => setOpened(false)} />
          </div>
        </PopoverPanel>
        {typeof value !== "string" && (
          <Tooltip label={goBack}>
            <ActionIcon
              size={28}
              variant="subtle"
              color="gray"
              aria-label={goBack}
              onClick={() => onChange(initial)}
            >
              <XIcon size={12} />
            </ActionIcon>
          </Tooltip>
        )}
      </span>
    </span>
  );
}

/** What an exact range's × says: "Back to last 7 days". */
function backTo(window: ListWindow): string {
  return fbs(
    [
      "Back to ",
      fbs.enum(window, {
        "1h": "last hour",
        "6h": "last 6 hours",
        "1d": "last day",
        "3d": "last 3 days",
        "7d": "last 7 days",
        "2w": "last 2 weeks",
        "30d": "last 30 days",
        "90d": "last 90 days",
        any: "any time",
      }),
    ],
    "Button beside an exact time range that puts back the window the page opens on",
  );
}

/** The panel's parts on their own, for the sheet that holds a list's other filters on a phone. */
export function TimeRangeSheet<T extends ListWindow>({
  onDone,
  ...props
}: TimeRangePickerProps<T> & {
  /** Closes the sheet, once an exact range is applied. */
  onDone: () => void;
}): ReactElement {
  const zone = useZoneSwitch();
  return <TimeRangeParts {...props} zone={zone} phone onDone={onDone} />;
}

/** The clock the picker reads and writes times on: the reader's, or theirs set to UTC. */
interface ZoneSwitch {
  clock: Clock;
  /** The reader's own zone. */
  home: string;
  utc: boolean;
  onUtc: (utc: boolean) => void;
}

function useZoneSwitch(): ZoneSwitch {
  const reader = useTimeClock();
  const [utc, onUtc] = useState(false);
  const clock = useMemo(() => (utc ? { ...reader, timeZone: "UTC" } : reader), [reader, utc]);
  return { clock, home: reader.timeZone, utc, onUtc };
}

/** "Last 7 days" for a window, "Dec 1–18" for days, and "Dec 14, 9:12–10:04 AM" for times. */
export function useTimeRangeLabel(
  value: ListWindow | ListDateRange | MomentRange,
  clock: Clock,
): string {
  const now = useNow();
  if (typeof value === "string") {
    return listWindowSentence(value);
  }
  if ("before" in value) {
    return momentRangeLabel(value, now ?? value.before, clock);
  }
  const from = calendarDayAt(value.from, clock.timeZone);
  const to = calendarDayAt(value.to, clock.timeZone);
  return from === null || to === null ? "" : dayRangeLabel(from, to, now ?? to, clock);
}

function TimeRangeParts<T extends ListWindow>({
  zone,
  phone,
  onDone,
  ...props
}: TimeRangePickerProps<T> & {
  zone: ZoneSwitch;
  phone: boolean;
  onDone: () => void;
}): ReactElement | null {
  const { presets, value, onChange, kept, compare } = props;
  const { clock, home, utc, onUtc } = zone;
  const now = useNow();
  // The server never draws it open, so there's always a time by then.
  if (now === null) {
    return null;
  }
  const times = props.exact === "times";
  const { timeZone } = clock;
  // The whole first day, so a day that's still partly kept can be picked.
  const oldest = kept ? startOfDay(now - kept.days * DAY, timeZone) : null;
  const span = listDatesSpan(value, now, timeZone);
  const range: MomentRange | null =
    span.from === null && oldest === null
      ? null
      : { from: Math.max(span.from ?? 0, oldest ?? 0), before: span.before ?? now };
  // "Last 7 days" starts partway through an eighth, so a list picked by days lights the seven after,
  // and none from before the oldest.
  const rolls = !times && typeof value === "string" && span.from !== null;
  const lit = range && {
    ...range,
    from: rolls ? Math.max((span.from ?? 0) + DAY - 1, oldest ?? 0) : range.from,
  };
  // Days alone have no use for a window shorter than one.
  const listed = inWindowOrder(presets).filter((preset) => times || !["1h", "6h"].includes(preset));
  return (
    <div className={classes.panel} data-phone={phone || undefined}>
      {kept && range && (
        <div className={classes.part}>
          <KeptStrip
            range={range}
            kept={kept}
            oldest={oldest ?? 0}
            now={now}
            clock={clock}
            compared={compare?.on ?? false}
          />
        </div>
      )}
      <div className={classes.part}>
        <div className={classes.pick} data-days={!times || undefined}>
          <div>
            <div className={classes.presets}>
              {listed.map((preset) => {
                const from = listDatesSpan(preset, now, timeZone).from;
                // Any time is all that's kept, however little that is.
                const gone = oldest !== null && from !== null && from < oldest;
                return (
                  <UnstyledButton
                    key={preset}
                    className={classes.preset}
                    disabled={gone}
                    aria-pressed={value === preset}
                    data-lit={value === preset || undefined}
                    // The panel opens on what's picked, here or in the month.
                    data-autofocus={value === preset || undefined}
                    onClick={() => onChange(preset)}
                  >
                    {listWindowSentence(preset)}
                    {gone && <LockSimpleIcon size={14} className={classes.end} />}
                  </UnstyledButton>
                );
              })}
            </div>
            {kept?.note && (
              <Text component="div" fz="xs" c="dimmed" pt={6}>
                {kept.note}
              </Text>
            )}
          </div>
          <DayRangeMonth
            // Opens on the month the range ends in, wherever it was picked.
            key={wallClock((range?.before ?? now) - 1, timeZone).date.slice(0, 7)}
            days={
              lit && {
                from: wallClock(lit.from, timeZone).date,
                to: wallClock(lit.before - 1, timeZone).date,
              }
            }
            oldest={oldest === null ? null : wallClock(oldest, timeZone).date}
            today={wallClock(now, timeZone).date}
            clock={clock}
            autoFocus={typeof value !== "string"}
            onPick={(days) => {
              if (props.exact === "days") {
                props.onChange(days);
                return;
              }
              const { from, before } = listDatesSpan(days, now, timeZone);
              if (from !== null && before !== null) {
                props.onChange({ from, before });
              }
            }}
          />
        </div>
      </div>
      {props.exact === "times" && (
        <div className={classes.part}>
          <Stack gap={10}>
            <RangeFields
              // A range picked anywhere else starts the fields again.
              key={`${JSON.stringify(value)} ${timeZone}`}
              range={range}
              following={typeof value === "string"}
              oldest={oldest}
              keptDays={kept?.days ?? 0}
              now={now}
              clock={clock}
              onApply={(next) => {
                props.onChange(next);
                onDone();
              }}
            />
            <Group justify="space-between" gap={8}>
              <Group gap={8} wrap="nowrap">
                <GlobeHemisphereWestIcon size={16} className={classes.quiet} />
                <SegmentedControl
                  size="xs"
                  aria-label={fbs("Time zone", "Names the switch between your time zone and UTC")}
                  data={[
                    { value: "home", label: zoneCityLabel(home, range?.before ?? now) },
                    { value: "utc", label: "UTC" },
                  ]}
                  value={utc ? "utc" : "home"}
                  onChange={(next) => onUtc(next === "utc")}
                />
              </Group>
              {range && (
                <Group gap={6} wrap="nowrap">
                  <ArrowsLeftRightIcon size={14} className={classes.quiet} />
                  <Text fz="sm" c="dimmed">
                    {durationSentence(range.before - range.from)}
                  </Text>
                </Group>
              )}
            </Group>
          </Stack>
        </div>
      )}
      {compare && range && (
        <div className={classes.part}>
          <CompareRow
            {...compare}
            range={range}
            oldest={oldest}
            keptDays={kept?.days ?? 0}
            now={now}
            clock={clock}
          />
        </div>
      )}
    </div>
  );
}

function startOfDay(at: number, timeZone: string): number {
  const { date } = wallClock(at, timeZone);
  return listDatesSpan({ from: date, to: date }, at, timeZone).from ?? at;
}

/** The range as long as this one that ends where it starts. */
function rangeBefore(range: MomentRange): MomentRange {
  return { from: range.from - (range.before - range.from), before: range.from };
}

/**
 * Everything kept as one strip: the range in it, the one before it dashed while they're compared,
 * and a little of what's too old, hatched, so where it stops is a place and not only an edge.
 */
function KeptStrip({
  range,
  kept,
  oldest,
  now,
  clock,
  compared,
}: {
  range: MomentRange;
  kept: TimeRangeKept;
  oldest: number;
  now: number;
  clock: Clock;
  compared: boolean;
}): ReactElement {
  const start = oldest - (now - oldest) * 0.1;
  const percent = (at: number) =>
    `${((Math.min(Math.max(at, oldest), now) - start) / (now - start)) * 100}%`;
  const before = rangeBefore(range);
  const { counts = [] } = kept;
  const tallest = Math.max(...counts, 1);
  const olderThan = fbs(
    ["Older than ", fbs.param("days", durationSentence(kept.days * DAY))],
    "Over the locked end of what a time range picker shows, where nothing is kept",
  );
  return (
    <Box __vars={{ "--kept-from": percent(oldest) }}>
      <div className={classes.strip}>
        <Box
          className={classes.range}
          __vars={{ "--from": percent(range.from), "--to": percent(range.before) }}
        />
        <div className={classes.bars}>
          {counts.map((count, index) => (
            <Box
              key={index}
              className={classes.bar}
              __vars={{ "--bar-height": `${(count / tallest) * 100}%` }}
            />
          ))}
        </div>
        <Tooltip label={olderThan}>
          <div className={classes.gone}>
            <LockSimpleIcon size={14} aria-label={olderThan} />
          </div>
        </Tooltip>
        {compared && before.from >= oldest && (
          <Box
            className={classes.before}
            __vars={{ "--from": percent(before.from), "--to": percent(before.before) }}
          />
        )}
      </div>
      <div className={classes.ends}>
        <span>{dateLabel(oldest, now, clock)}</span>
        <span>
          <fbt desc="At the newest end of a strip showing everything kept">Now</fbt>
        </span>
      </div>
    </Box>
  );
}

/** Both ends, typed or pasted, applied together. */
function RangeFields({
  range,
  following,
  oldest,
  keptDays,
  now,
  clock,
  onApply,
}: {
  range: MomentRange | null;
  /** Whether the range moves with the clock, so it ends now. */
  following: boolean;
  oldest: number | null;
  keptDays: number;
  now: number;
  clock: Clock;
  onApply: (range: MomentRange) => void;
}): ReactElement {
  // What the fields opened with, though the clock goes on.
  const [shown] = useState(() => ({
    from: range ? momentText(range.from, now, clock) : "",
    before:
      following || !range
        ? fbs("Now", "In the field for when a time range ends")
        : momentText(range.before, now, clock),
    range,
  }));
  const [from, setFrom] = useState(shown.from);
  const [before, setBefore] = useState(shown.before);
  // An end left as it was keeps its seconds, which the field doesn't show. The start stays the one
  // shown while the clock goes on.
  const start =
    shown.range && from === shown.from ? shown.range.from : parseMoment(from, now, clock);
  const end =
    shown.range && before === shown.before
      ? following
        ? now
        : shown.range.before
      : parseMoment(before, now, clock);
  const notTime = fbs("Not a time", "Under a time range's field when what's typed isn't a time");
  let problem: string | null = null;
  if (start === null) {
    problem = from === "" ? null : notTime;
  } else if (oldest !== null && start < oldest) {
    problem = fbs(
      ["Only kept for ", fbs.param("days", durationSentence(keptDays * DAY))],
      "Under a time range's first field when it starts before anything that's kept",
    );
  } else if (end !== null && start >= end) {
    problem = fbs(
      "Starts after it ends",
      "Under a time range's first field when it's later than the last",
    );
  }
  const next =
    start !== null && end !== null && problem === null ? { from: start, before: end } : null;
  return (
    <form
      className={classes.fields}
      onSubmit={(event) => {
        event.preventDefault();
        if (next) {
          onApply(next);
        }
      }}
    >
      <TextInput
        size="xs"
        label={fbs("Start", "Field for when a time range starts")}
        value={from}
        error={problem}
        onChange={(event) => setFrom(event.currentTarget.value)}
      />
      <TextInput
        size="xs"
        label={fbs("End", "Field for when a time range ends")}
        value={before}
        error={end === null && before !== "" && notTime}
        onChange={(event) => setBefore(event.currentTarget.value)}
      />
      <Button
        type="submit"
        size="xs"
        disabled={!next || (from === shown.from && before === shown.before)}
      >
        <fbt desc="Button that sets a time range to the start and end typed">Apply</fbt>
      </Button>
    </form>
  );
}

/** The switch that compares with the range before, or why there's nothing to compare with. */
function CompareRow({
  range,
  oldest,
  keptDays,
  now,
  clock,
  on,
  onChange,
}: {
  range: MomentRange;
  oldest: number | null;
  keptDays: number;
  now: number;
  clock: Clock;
  on: boolean;
  onChange: (on: boolean) => void;
}): ReactElement {
  const before = rangeBefore(range);
  const possible = oldest === null || before.from >= oldest;
  const label = fbs(
    "Compare with the period before",
    "Switch in a time range picker that also draws the period before the one picked",
  );
  return (
    <Group gap={12} wrap="nowrap">
      <span className={classes.dashes} />
      <Stack gap={0} flex={1} miw={0}>
        <Text fz="sm" fw={500}>
          {label}
        </Text>
        <Text fz="xs" c="dimmed">
          {possible
            ? momentRangeLabel(before, now, clock, { day: true })
            : fbs(
                [
                  "The ",
                  fbs.param("range", durationSentence(range.before - range.from)),
                  " before go back further than the ",
                  fbs.param("kept", durationSentence(keptDays * DAY)),
                  " kept.",
                ],
                "Why a time range can’t be compared with the one before it, like The 20 days before go back further than the 30 days kept",
              )}
        </Text>
      </Stack>
      <Switch
        aria-label={label}
        checked={on && possible}
        disabled={!possible}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
    </Group>
  );
}
