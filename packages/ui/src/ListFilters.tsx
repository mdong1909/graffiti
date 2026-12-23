import { usePhone } from "@graffiti/client/phone.ts";
import { listDateRange } from "@graffiti/shared/listDates.ts";
import type { ListDateRange, ListWindow } from "@graffiti/shared/listDates.ts";
import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { calendarDayAt, dayRangeLabel } from "@graffiti/shared/time/time.ts";
import { ActionIcon, Button, CloseButton, TextInput, Tooltip, UnstyledButton } from "@mantine/core";
import { CalendarBlankIcon, FunnelSimpleIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { CountBadge } from "./CountBadge.tsx";
import { PopoverPanel } from "./PopoverPanel.tsx";
import { useNow, useTimeClock } from "./TimeProvider.tsx";
import { TimeWindow, listWindowSentence } from "./TimeWindow.tsx";

import classes from "./ListFilters.module.css";

/** One choice in a list's filter panel, and the chip it becomes once it's applied. */
export interface ListFilterOption {
  value: string;
  label: string;
  /** Its mark at 14px: a kind's icon in its color, an app's logo, a face. */
  mark?: ReactNode | undefined;
  /** Its color once picked; gray without one. */
  color?: ToolColor | undefined;
  /** How many things it has. */
  count?: number | undefined;
  /** What its chip says, when the label only reads under its heading: "Sent by you" for "You". */
  chip?: string | undefined;
}

/**
 * One heading's choices in a filter panel. Any number of them with `value` as a list, empty for
 * all. Exactly one with `initial`, the one a list starts with, which gets no chip; or, where
 * `initial` is null, one at most. Past ten choices, a heading gets a box that finds one.
 */
export type ListFilterGroup = {
  title: string;
  options: ReadonlyArray<ListFilterOption>;
} & (
  | {
      value: ReadonlyArray<string>;
      initial?: undefined;
      onChange: (value: Array<string>) => void;
    }
  | { value: string; initial: string; onChange: (value: string) => void }
  | { value: string | null; initial: null; onChange: (value: string | null) => void }
);

/** How far back a list goes: one of a few windows, or any two days where it takes `onDays`. */
export interface ListFilterDates<T extends ListWindow> {
  presets: ReadonlyArray<T>;
  /** The window the page opens on. */
  initial: NoInfer<T>;
  value: NoInfer<T> | ListDateRange;
  onChange: (window: NoInfer<T>) => void;
  /** Offers a first and last day too, and takes them. */
  onDays?: ((days: ListDateRange) => void) | undefined;
}

/**
 * How a page narrows its list, in one row and one order: whose and which sources (`lead`), text
 * search, dates, then a button for everything else. What's applied follows on a line of its own,
 * each as a chip that removes it. On a phone the dates move behind the button with the choices,
 * which opens as a sheet.
 *
 * The page keeps the state, usually in its address (`parseListDates`, `listDatesText`), and each
 * pick applies at once. Only pass `search` when the app's own search can't look through the list.
 * A list column's header is a `ListHeader`, which has the same panel and chips.
 *
 * ```tsx
 * <ListFilters
 *   title="Filter sessions"
 *   search={{ label: "Search sessions", value: words, onChange: setWords }}
 *   dates={{ presets: ["7d", "30d", "any"], initial: "30d", value: dates, onChange: setDates, onDays: setDates }}
 *   choices={[{ title: "Harness", options: harnesses, value: picked, onChange: setPicked }]}
 *   onClear={clear}
 * />
 * ```
 */
export function ListFilters<T extends ListWindow>({
  title,
  lead,
  search,
  dates,
  choices = [],
  onClear,
}: {
  /** What the button opens: "Filter sessions". */
  title: string;
  /** Whose things and which sources, before the rest: a `ScopeSwitch`, then `SourceToggles`. */
  lead?: ReactNode | undefined;
  search?: { label: string; value: string; onChange: (value: string) => void } | undefined;
  dates?: ListFilterDates<T> | undefined;
  /** What the button opens. A group with nothing to pick yet is left out of the panel. */
  choices?: ReadonlyArray<ListFilterGroup> | undefined;
  /** Puts the dates and every choice back as the page opens, in one change. The words stay. */
  onClear: () => void;
}) {
  const phone = usePhone() === true;
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const range = useDateRangeLabel(dates?.value);
  const windows = dates && windowGroup(dates);

  const applied: Array<AppliedFilter> = appliedFilters(choices);
  const past = windows ? appliedFilters([windows]).map((each) => ({ ...each, onPhone: true })) : [];
  if (dates && range) {
    applied.unshift({
      key: "dates",
      option: { value: "dates", label: range, mark: <CalendarBlankIcon size={14} /> },
      remove: () => dates.onChange(dates.initial),
    });
  }
  const chips = [...past, ...applied];
  const count = phone ? chips.length : applied.length;
  const onDays = dates?.onDays;
  const days =
    dates && onDays ? (
      <DateRangeFields
        value={typeof dates.value === "string" ? null : dates.value}
        onApply={(next) => {
          setPicking(false);
          setOpen(false);
          onDays(next);
        }}
      />
    ) : null;

  return (
    <div className={classes.root}>
      <div className={classes.row}>
        {lead}
        {search && <SearchBox {...search} />}
        <div className={classes.end}>
          {dates && (
            <div className={classes.dates}>
              <TimeWindow
                choices={dates.presets}
                value={typeof dates.value === "string" ? dates.value : null}
                onChange={(next) => dates.onChange(next)}
              />
              {days && (
                <PopoverPanel
                  label={pickDates()}
                  title={pickDates()}
                  opened={picking}
                  onChange={setPicking}
                  position="bottom-end"
                  // Two dates and Apply on one line.
                  width={390}
                  trapFocus
                  target={
                    <DatesButton
                      picked={range !== null}
                      opened={picking}
                      onClick={() => setPicking(!picking)}
                    />
                  }
                >
                  <div className={classes.panel}>{days}</div>
                </PopoverPanel>
              )}
            </div>
          )}
          {(dates || choices.length > 0) && (
            <FilterPanel
              title={title}
              choices={phone && windows ? [windows, ...choices] : choices}
              days={phone ? days : null}
              applied={count}
              opened={open}
              onOpened={setOpen}
              onClear={onClear}
              target={
                <Button
                  variant="default"
                  leftSection={<FunnelSimpleIcon size={16} />}
                  className={classes.button}
                  data-phone={choices.length === 0 || undefined}
                  data-applied={count > 0 || undefined}
                  aria-label={filterButtonName(title, count)}
                  onClick={() => setOpen(!open)}
                >
                  <span className={classes.buttonWord}>
                    <fbt desc="Button that opens a list's filters">Filter</fbt>
                  </span>
                  <CountBadge count={count} />
                </Button>
              }
            />
          )}
        </div>
      </div>
      <FilterChips
        applied={chips}
        onOpen={(key) => (key === "dates" && !phone ? setPicking(true) : setOpen(true))}
        onClear={onClear}
      />
    </div>
  );
}

/** What a filter button is called, whatever of it shows: "Filter feedback, 3 applied". */
export function filterButtonName(title: string, applied: number): string {
  return applied === 0
    ? title
    : fbs(
        [fbs.param("title", title), ", ", fbs.param("count", applied), " applied"],
        "Names a list's filter button, like Filter feedback, with how many filters are applied",
      );
}

function pickDates(): string {
  return fbs("Pick dates", "Button and panel that narrow a list to the days between two dates");
}

/** "Dec 1–18" for days picked by hand; null for a window. */
function useDateRangeLabel(dates: ListWindow | ListDateRange | undefined): string | null {
  const now = useNow();
  const clock = useTimeClock();
  if (dates === undefined || typeof dates === "string") {
    return null;
  }
  const from = calendarDayAt(dates.from, clock.timeZone);
  const to = calendarDayAt(dates.to, clock.timeZone);
  return from === null || to === null ? null : dayRangeLabel(from, to, now ?? to, clock);
}

/** The windows as a heading's choices, for a phone's sheet. None is picked while days are. */
function windowGroup<T extends ListWindow>(dates: ListFilterDates<T>): ListFilterGroup {
  return {
    title: fbs("Dates", "Heading of how far back a list goes, in its filters"),
    options: dates.presets.map((preset) => ({ value: preset, label: listWindowSentence(preset) })),
    value: typeof dates.value === "string" ? dates.value : "",
    initial: dates.initial,
    onChange: (next) => {
      const preset = dates.presets.find((each) => each === next);
      if (preset) {
        dates.onChange(preset);
      }
    },
  };
}

function SearchBox({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <TextInput
      className={classes.search}
      aria-label={label}
      placeholder={label}
      leftSection={<MagnifyingGlassIcon size={16} />}
      rightSection={
        value && (
          <CloseButton
            size="sm"
            aria-label={fbs("Clear search", "Button that empties a list's search box")}
            onClick={() => onChange("")}
          />
        )
      }
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  );
}

/** The popover gives it its ref and `aria-*` attributes, which the tooltip would otherwise take. */
function DatesButton({
  picked,
  opened,
  ...props
}: {
  picked: boolean;
  opened: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip label={pickDates()} disabled={opened}>
      <ActionIcon
        variant={picked ? "light" : "default"}
        size="input-sm"
        aria-label={pickDates()}
        {...props}
      >
        <CalendarBlankIcon size={16} />
      </ActionIcon>
    </Tooltip>
  );
}

/** Two days, applied together, since a list between one new day and one old one is never asked for. */
function DateRangeFields({
  value,
  onApply,
}: {
  value: ListDateRange | null;
  onApply: (range: ListDateRange) => void;
}) {
  const [from, setFrom] = useState(value?.from ?? "");
  const [to, setTo] = useState(value?.to ?? "");
  const range = listDateRange(from, to);
  return (
    <form
      className={classes.days}
      onSubmit={(event) => {
        event.preventDefault();
        if (range) {
          onApply(range);
        }
      }}
    >
      <TextInput
        type="date"
        size="xs"
        label={fbs("From", "First day of the dates a list is narrowed to")}
        value={from}
        max={to || undefined}
        onChange={(event) => setFrom(event.currentTarget.value)}
      />
      <TextInput
        type="date"
        size="xs"
        label={fbs("To", "Last day of the dates a list is narrowed to")}
        value={to}
        min={from || undefined}
        onChange={(event) => setTo(event.currentTarget.value)}
      />
      <Button type="submit" size="xs" disabled={!range}>
        <fbt desc="Button that narrows a list to the two dates picked">Apply</fbt>
      </Button>
    </form>
  );
}

/** A choice that narrows or reorders the list, and how to take it off. */
export interface AppliedFilter {
  key: string;
  option: ListFilterOption;
  remove: () => void;
  /** Only on a phone, since the row shows it anywhere wider. */
  onPhone?: boolean | undefined;
}

/** Each choice that's applied, in the panel's order. */
export function appliedFilters(choices: ReadonlyArray<ListFilterGroup>): Array<AppliedFilter> {
  return choices.flatMap((group) =>
    group.options
      .filter(({ value }) => isPicked(group, value) && value !== group.initial)
      .map((option) => ({
        key: `${group.title}:${option.value}`,
        option,
        remove: () => {
          if (group.initial === undefined) {
            toggle(group, option.value);
          } else if (group.initial === null) {
            group.onChange(null);
          } else {
            group.onChange(group.initial);
          }
        },
      })),
  );
}

/**
 * What's applied, each as a chip: its × removes it, and the rest of it opens where it was picked.
 * Nothing at all while nothing is.
 */
export function FilterChips({
  applied,
  onOpen,
  onClear,
}: {
  applied: ReadonlyArray<AppliedFilter>;
  onOpen: (key: string) => void;
  onClear: () => void;
}) {
  if (applied.length === 0) {
    return null;
  }
  return (
    <div className={classes.chips} data-phone={applied.every((each) => each.onPhone) || undefined}>
      {applied.map(({ key, option, remove, onPhone }) => (
        <span
          key={key}
          className={classes.chip}
          data-phone={onPhone}
          style={option.color && toolColorVars(option.color)}
        >
          <UnstyledButton className={classes.chipLabel} onClick={() => onOpen(key)}>
            {option.mark}
            {option.chip ?? option.label}
          </UnstyledButton>
          <CloseButton
            size="sm"
            aria-label={fbs(
              ["Remove ", fbs.param("filter", option.chip ?? option.label)],
              "Names the × that removes a filter applied to a list, with the filter",
            )}
            onClick={remove}
          />
        </span>
      ))}
      <ClearButton size="compact-sm" onClear={onClear} />
    </div>
  );
}

/**
 * The panel a filter button opens: a heading for each group of choices, each choice with its mark
 * and how many it has. It stays open while someone picks, and is a sheet on a phone.
 */
export function FilterPanel({
  title,
  choices,
  days = null,
  applied,
  opened,
  onOpened,
  onClear,
  target,
}: {
  title: string;
  choices: ReadonlyArray<ListFilterGroup>;
  /** The fields for days picked by hand, under the first group. */
  days?: ReactNode | undefined;
  applied: number;
  opened: boolean;
  onOpened: (opened: boolean) => void;
  onClear: () => void;
  /** The button, which toggles it. */
  target: ReactElement;
}) {
  const groups = choices.filter(({ options }) => options.length > 0);
  return (
    <PopoverPanel
      label={title}
      title={title}
      opened={opened}
      onChange={onOpened}
      position="bottom-end"
      trapFocus
      action={applied > 0 && <ClearButton size="compact-xs" onClear={onClear} />}
      target={target}
    >
      <div className={classes.panel}>
        {groups.map((group, index) => (
          <FilterGroup key={group.title} group={group}>
            {index === 0 && days}
          </FilterGroup>
        ))}
        {groups.length === 0 && (
          <span className={classes.rest}>
            <fbt desc="In a list's filters while the list has nothing to narrow">
              Nothing to filter yet
            </fbt>
          </span>
        )}
      </div>
    </PopoverPanel>
  );
}

/** Past this many choices, a group shows only the first few, and a box finds the rest. */
const FIND_AFTER = 10;
const SHOWN_UNFOUND = 8;

function FilterGroup({ group, children }: { group: ListFilterGroup; children?: ReactNode }) {
  const [words, setWords] = useState("");
  const [all, setAll] = useState(false);
  const needle = words.trim().toLowerCase();
  const long = group.options.length > FIND_AFTER;
  const matching = group.options.filter((option) => option.label.toLowerCase().includes(needle));
  const shown =
    long && !needle && !all
      ? matching.filter((option, index) => index < SHOWN_UNFOUND || isPicked(group, option.value))
      : matching;
  const find = fbs(
    ["Find in ", fbs.param("group", group.title)],
    "Box over a long group of a list's filters, like Projects, that finds one by name",
  );
  return (
    <div role="group" aria-label={group.title} className={classes.group}>
      <span className={classes.groupTitle}>{group.title}</span>
      {long && (
        <TextInput
          size="xs"
          aria-label={find}
          placeholder={find}
          leftSection={<MagnifyingGlassIcon size={12} />}
          value={words}
          onChange={(event) => setWords(event.currentTarget.value)}
        />
      )}
      <div className={classes.options}>
        {shown.map((option) => {
          const picked = isPicked(group, option.value);
          return (
            <UnstyledButton
              key={option.value}
              className={classes.option}
              aria-pressed={picked}
              data-picked={picked || undefined}
              style={option.color && toolColorVars(option.color)}
              onClick={() => toggle(group, option.value)}
            >
              {option.mark}
              <span className={classes.optionLabel}>{option.label}</span>
              {option.count !== undefined && (
                <span className={classes.optionCount}>{option.count}</span>
              )}
            </UnstyledButton>
          );
        })}
        {matching.length > shown.length && (
          <UnstyledButton className={classes.rest} onClick={() => setAll(true)}>
            {fbs(
              [fbs.param("count", matching.length - shown.length), " more"],
              "Button after the first few of a filter's many choices that shows the rest",
            )}
          </UnstyledButton>
        )}
        {matching.length === 0 && (
          <span className={classes.rest}>
            <fbt desc="In a list's filters, when no choice matches the words typed">No matches</fbt>
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

function ClearButton({
  size,
  onClear,
}: {
  size: "compact-xs" | "compact-sm";
  onClear: () => void;
}) {
  return (
    <Button size={size} variant="subtle" color="gray" className={classes.clear} onClick={onClear}>
      <fbt desc="Button that removes every filter applied to a list">Clear</fbt>
    </Button>
  );
}

function isPicked(group: ListFilterGroup, value: string): boolean {
  return group.initial === undefined ? group.value.includes(value) : group.value === value;
}

/** Picks a choice, or takes it off where a group can do without it. */
function toggle(group: ListFilterGroup, value: string): void {
  if (group.initial === undefined) {
    // In the order listed, whatever order they're picked in.
    group.onChange(
      group.options
        .map((option) => option.value)
        .filter((each) =>
          each === value ? !group.value.includes(each) : group.value.includes(each),
        ),
    );
  } else if (group.initial === null) {
    group.onChange(group.value === value ? null : value);
  } else {
    group.onChange(value);
  }
}
