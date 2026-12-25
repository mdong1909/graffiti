import { usePhone } from "@graffiti/client/phone.ts";
import type { ListWindow } from "@graffiti/shared/listDates.ts";
import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { Button, CloseButton, SegmentedControl, TextInput, UnstyledButton } from "@mantine/core";
import {
  CalendarBlankIcon,
  FunnelSimpleIcon,
  MagnifyingGlassIcon,
  MinusCircleIcon,
} from "@phosphor-icons/react";
import { fbs } from "fbtee";
import { Fragment, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { CountBadge } from "./CountBadge.tsx";
import { PlaceholderShape } from "./loading/Placeholder.tsx";
import { PopoverPanel } from "./PopoverPanel.tsx";
import { useTimeClock } from "./TimeProvider.tsx";
import { TimeRangePicker, TimeRangeSheet, useTimeRangeLabel } from "./TimeRangePicker.tsx";
import type { TimeRangePickerProps } from "./TimeRangePicker.tsx";
import { TimeWindow, listWindowSentence } from "./TimeWindow.tsx";

import classes from "./ListFilters.module.css";

/** One choice in a list's filter panel, and the chip it becomes once it's applied. */
export interface ListFilterOption {
  value: string;
  label: string;
  /** Its mark at 14px: a kind's icon in its color, an app's logo, a face. */
  mark?: ReactNode | undefined;
  /** Its color once picked; gray without one. */
  color?: ToolColor | "gray" | undefined;
  /** How many things it has. */
  count?: number | undefined;
  /** What its chip says, when the label only reads under its heading: "Sent by you" for "You". */
  chip?: string | undefined;
}

/**
 * One heading's choices in a filter panel. Any number of them with `value` as a list, empty for
 * all. Exactly one with `initial`, the one a list starts with, which gets no chip; or, where
 * `initial` is null, one at most. Past ten choices, a heading gets a box that finds one, which
 * `find` words: "Find a repository".
 */
export type ListFilterGroup = {
  title: string;
  /** What the box over a long group says, for a group that can grow past ten choices. */
  find?: string | undefined;
  /** With `load`, only what names the picks before the panel has opened, or nothing. */
  options: ReadonlyArray<ListFilterOption>;
  /** Reads the choices once the panel is open, for ones that cost a query, as counts do. */
  load?: LoadFilterOptions | undefined;
} & (
  | {
      value: ReadonlyArray<string>;
      initial?: undefined;
      /**
       * Whether the list is everything but what's picked. Passing it at all offers the switch
       * between "Only these" and "All but these", for a list people rule things out of.
       */
      leave?: boolean | undefined;
      onChange: (value: Array<string>, leave: boolean) => void;
    }
  | { value: string; initial: string; onChange: (value: string) => void }
  | { value: string | null; initial: null; onChange: (value: string | null) => void }
);

/**
 * A part that reads a group's choices (a `PagePart`): it shows `waiting` until they're in, then
 * what `draw` makes of them. Whatever's picked is listed too, though the read left it out.
 */
export type LoadFilterOptions = (group: {
  waiting: ReactNode;
  draw: (options: ReadonlyArray<ListFilterOption>) => ReactNode;
}) => ReactNode;

/**
 * How far back a list goes: one of a few windows (`exact: false`), or any two days or times as well,
 * picked in a `TimeRangePicker`.
 */
export type ListFilterDates<T extends ListWindow> =
  | TimeRangePickerProps<T>
  | (Pick<TimeRangePickerProps<T>, "presets" | "initial"> & {
      exact: false;
      value: NoInfer<T>;
      onChange: (window: NoInfer<T>) => void;
    });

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
 *   dates={{ presets: ["7d", "30d", "any"], initial: "30d", exact: "days", value: dates, onChange: setDates }}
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
  changed = false,
  nothing = false,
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
  /**
   * Whether `lead` or the dates narrow the list too, for a page whose `onClear` puts those back:
   * Clear then follows `lead` while no chip is there to have it.
   */
  changed?: boolean | undefined;
  /** Whether the list is empty under these filters, and says so with a Clear of its own. */
  nothing?: boolean | undefined;
  /** Puts the dates and every choice back as the page opens, in one change. The words stay. */
  onClear: () => void;
}) {
  const phone = usePhone() === true;
  const [open, setOpen] = useState(false);
  // The choices picked from groups that load, which name their chips until the page does.
  const [met, setMet] = useState<ReadonlyMap<string, ListFilterOption>>(new Map());
  const applied = appliedFilters(choices, met);
  const past = useAppliedDates(dates);
  const count = applied.length + (phone && past ? 1 : 0);

  return (
    <div className={classes.root}>
      <div className={classes.row}>
        {lead}
        {changed && !nothing && applied.length === 0 && (
          <span className={classes.leadClear} data-wide={past !== null || undefined}>
            <ClearButton size="compact-sm" onClear={onClear} />
          </span>
        )}
        {search && <SearchBox {...search} />}
        <div className={classes.end}>
          {dates && (
            <div className={classes.dates}>
              {dates.exact ? (
                <TimeRangePicker {...dates} />
              ) : (
                <TimeWindow
                  choices={dates.presets}
                  value={dates.value}
                  onChange={(next) => dates.onChange(next)}
                />
              )}
            </div>
          )}
          {(dates || choices.length > 0) && (
            <FilterPanel
              title={title}
              choices={choices}
              dates={phone && dates && <SheetDates dates={dates} onDone={() => setOpen(false)} />}
              applied={count}
              opened={open}
              onOpened={setOpen}
              onClear={onClear}
              onPick={(title, option) =>
                setMet((before) => new Map(before).set(metKey(title, option.value), option))
              }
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
        applied={past ? [past, ...applied] : applied}
        onOpen={() => setOpen(true)}
        onClear={nothing ? undefined : onClear}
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

/** The dates a list is narrowed to, as a phone's chip: anywhere wider, the control says them. */
function useAppliedDates<T extends ListWindow>(
  dates: ListFilterDates<T> | undefined,
): AppliedFilter | null {
  const clock = useTimeClock();
  const label = useTimeRangeLabel(dates?.value ?? "any", clock);
  return dates && dates.value !== dates.initial
    ? {
        key: "dates",
        option: { value: "dates", label, mark: <CalendarBlankIcon size={14} /> },
        remove: () => dates.onChange(dates.initial),
        onPhone: true,
      }
    : null;
}

/** The dates in a phone's sheet, before the choices. */
function SheetDates<T extends ListWindow>({
  dates,
  onDone,
}: {
  dates: ListFilterDates<T>;
  onDone: () => void;
}) {
  const title = fbs("Dates", "Heading of how far back a list goes, in its filters");
  if (dates.exact) {
    return (
      <div role="group" aria-label={title} className={classes.group}>
        <span className={classes.groupTitle}>{title}</span>
        <TimeRangeSheet {...dates} onDone={onDone} />
      </div>
    );
  }
  return (
    <FilterGroup
      group={{
        title,
        options: dates.presets.map((preset) => ({
          value: preset,
          label: listWindowSentence(preset),
        })),
        value: dates.value,
        initial: dates.initial,
        onChange: (next) => {
          const preset = dates.presets.find((each) => each === next);
          if (preset) {
            dates.onChange(preset);
          }
        },
      }}
    />
  );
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

/** A choice that narrows or reorders the list, and how to take it off. */
export interface AppliedFilter {
  key: string;
  option: ListFilterOption;
  remove: () => void;
  /** Only on a phone, since the row shows it anywhere wider. */
  onPhone?: boolean | undefined;
}

const metKey = (title: string, value: string) => `${title}:${value}`;

/**
 * Each choice that's applied, in the panel's order. One the group doesn't list is named as `met`
 * has it, or else by its value: a link can ask for something the list has nothing of.
 */
export function appliedFilters(
  choices: ReadonlyArray<ListFilterGroup>,
  met: ReadonlyMap<string, ListFilterOption> = new Map(),
): Array<AppliedFilter> {
  return choices.flatMap((group) =>
    pickedOptions(group, met)
      .filter(({ value }) => value !== group.initial)
      .map((option) => ({
        key: metKey(group.title, option.value),
        option: isLeft(group) ? leftOut(option) : option,
        remove: () => {
          if (group.initial === undefined) {
            toggle(group, option.value, isLeft(group));
          } else if (group.initial === null) {
            group.onChange(null);
          } else {
            group.onChange(group.initial);
          }
        },
      })),
  );
}

/** What's picked in a group: what it lists in its own order, then anything it doesn't list. */
function pickedOptions(
  group: ListFilterGroup,
  met: ReadonlyMap<string, ListFilterOption>,
): Array<ListFilterOption> {
  const picked =
    group.initial === undefined ? group.value : group.value === null ? [] : [group.value];
  const listed = group.options.filter(({ value }) => picked.includes(value));
  const unlisted = picked.filter((value) => !listed.some((option) => option.value === value));
  return [
    ...listed,
    ...unlisted.map((value) => met.get(metKey(group.title, value)) ?? { value, label: value }),
  ];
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
  onOpen: () => void;
  /** Left out while something else on the page has the way back. */
  onClear?: (() => void) | undefined;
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
          <UnstyledButton className={classes.chipLabel} onClick={onOpen}>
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
      {onClear && <ClearButton size="compact-sm" onClear={onClear} />}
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
  dates = null,
  applied,
  opened,
  onOpened,
  onClear,
  onPick = () => {},
  target,
}: {
  title: string;
  choices: ReadonlyArray<ListFilterGroup>;
  /** How far back the list goes, before the groups. */
  dates?: ReactNode | undefined;
  applied: number;
  opened: boolean;
  onOpened: (opened: boolean) => void;
  onClear: () => void;
  /** Told of each choice picked in a group that loads, with the group's title. */
  onPick?: ((title: string, option: ListFilterOption) => void) | undefined;
  /** The button, which toggles it. */
  target: ReactElement;
}) {
  const groups = choices.filter(({ options, load }) => options.length > 0 || load);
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
        {dates}
        {groups.map((group) =>
          group.load ? (
            <Fragment key={group.title}>
              {group.load({
                waiting: <FilterGroup group={{ ...group, options: [] }} loading />,
                draw: (options) => (
                  <FilterGroup
                    group={{ ...group, options: withPicked(options, group) }}
                    onPick={(option) => onPick(group.title, option)}
                  />
                ),
              })}
            </Fragment>
          ) : (
            <FilterGroup key={group.title} group={group} />
          ),
        )}
        {groups.length === 0 && !dates && <NothingYet />}
      </div>
    </PopoverPanel>
  );
}

/** Past this many choices, a group shows only the first few, and a box finds the rest. */
const FIND_AFTER = 10;
const SHOWN_UNFOUND = 8;

/** What a group's `options` lists, with whatever's picked in `group` that they don't have. */
function withPicked(
  options: ReadonlyArray<ListFilterOption>,
  group: ListFilterGroup,
): Array<ListFilterOption> {
  const listed = new Set(options.map(({ value }) => value));
  return [...options, ...pickedOptions(group, new Map()).filter(({ value }) => !listed.has(value))];
}

function NothingYet() {
  return (
    <span className={classes.rest}>
      <fbt desc="In a list's filters while the list has nothing to narrow">
        Nothing to filter yet
      </fbt>
    </span>
  );
}

/** How wide a group's placeholders are, about a name each. */
const LOADING_WIDTHS = [104, 132, 88, 120];

function FilterGroup({
  group,
  loading = false,
  onPick,
}: {
  group: ListFilterGroup;
  /** Draws placeholders for the choices. */
  loading?: boolean | undefined;
  onPick?: ((option: ListFilterOption) => void) | undefined;
}) {
  const [words, setWords] = useState("");
  // Chosen before any choice is picked, there's nothing yet for the page to keep it with.
  const [ready, setReady] = useState(false);
  const leave = group.initial === undefined && group.value.length > 0 ? isLeft(group) : ready;
  const [all, setAll] = useState(false);
  const needle = words.trim().toLowerCase();
  const long = group.options.length > FIND_AFTER;
  const matching = group.options.filter((option) => option.label.toLowerCase().includes(needle));
  const shown =
    long && !needle && !all
      ? matching.filter((option, index) => index < SHOWN_UNFOUND || isPicked(group, option.value))
      : matching;
  const find =
    group.find ??
    fbs(
      "Find one",
      "Box over a long group of a list's filters that finds one of its choices by name, when the group has no words of its own for it",
    );
  return (
    <div role="group" aria-label={group.title} className={classes.group}>
      <div className={classes.groupHead}>
        <span className={classes.groupTitle}>{group.title}</span>
        {group.initial === undefined && group.leave !== undefined && (
          <KeepOrLeave
            title={group.title}
            leave={leave}
            disabled={loading}
            onChange={(next) => {
              setReady(next);
              group.onChange([...group.value], next);
            }}
          />
        )}
      </div>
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
        {loading &&
          LOADING_WIDTHS.map((width) => (
            <PlaceholderShape key={width} width={width} height={30} radius="sm" />
          ))}
        {shown.map((option) => {
          const picked = isPicked(group, option.value);
          return (
            <UnstyledButton
              key={option.value}
              className={classes.option}
              aria-pressed={picked}
              data-picked={picked || undefined}
              data-left={(picked && leave) || undefined}
              style={option.color && toolColorVars(option.color)}
              onClick={() => {
                onPick?.(option);
                toggle(group, option.value, leave);
              }}
            >
              {picked && leave ? <MinusCircleIcon size={14} /> : option.mark}
              <OptionLabel label={option.label} />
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
        {!loading && group.options.length === 0 && <NothingYet />}
        {group.options.length > 0 && matching.length === 0 && (
          <span className={classes.rest}>
            <fbt desc="In a list's filters, when no choice matches the words typed">No matches</fbt>
          </span>
        )}
      </div>
    </div>
  );
}

/** Whether a group shows only what's picked in it or everything else. */
function KeepOrLeave({
  title,
  leave,
  disabled,
  onChange,
}: {
  title: string;
  leave: boolean;
  disabled: boolean;
  onChange: (leave: boolean) => void;
}) {
  return (
    <SegmentedControl
      size="xs"
      disabled={disabled}
      aria-label={fbs(
        [fbs.param("group", title), ": keep or leave out"],
        "Names the switch beside a heading in a list's filters, like People, between showing only what's picked and everything but it",
      )}
      data={[
        {
          value: "keep",
          label: fbs("Only these", "In a list's filters: show only the choices picked"),
        },
        {
          value: "leave",
          label: fbs("All but these", "In a list's filters: hide the choices picked"),
        },
      ]}
      value={leave ? "leave" : "keep"}
      onChange={(next) => onChange(next === "leave")}
    />
  );
}

/** A choice's name on one line. A path too long for it loses its folders first, never its last part. */
function OptionLabel({ label }: { label: string }) {
  const end = label.lastIndexOf("/") + 1;
  return (
    <span className={classes.optionLabel} title={label}>
      {end > 0 && <span className={classes.folders}>{label.slice(0, end)}</span>}
      <span className={classes.name}>{label.slice(end)}</span>
    </span>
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

/** Whether a group's picks are what the list leaves out. */
function isLeft(group: ListFilterGroup): boolean {
  return group.initial === undefined && group.leave === true;
}

/** A choice left out, as its chip: "Not Ada". */
export function leftOut(option: ListFilterOption): ListFilterOption {
  return {
    value: option.value,
    label: option.label,
    mark: <MinusCircleIcon size={14} />,
    chip: fbs(
      ["Not ", fbs.param("choice", option.chip ?? option.label)],
      "A filter applied to a list that leaves something out, like Not Ada",
    ),
  };
}

/** Picks a choice, or takes it off where a group can do without it. */
function toggle(group: ListFilterGroup, value: string, leave: boolean): void {
  if (group.initial === undefined) {
    const next = group.value.includes(value)
      ? group.value.filter((each) => each !== value)
      : [...group.value, value];
    // In the order listed, whatever order they're picked in, then any the group doesn't list.
    const listed = group.options.map((option) => option.value);
    group.onChange(
      [
        ...listed.filter((each) => next.includes(each)),
        ...next.filter((each) => !listed.includes(each)),
      ],
      leave,
    );
  } else if (group.initial === null) {
    group.onChange(group.value === value ? null : value);
  } else {
    group.onChange(value);
  }
}
