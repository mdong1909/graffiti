import { numberFormats } from "@graffiti/shared/format/format.js";
import { timeOfDayLabel, weekdayLabel } from "@graffiti/shared/time/time.ts";
import type { Clock } from "@graffiti/shared/time/time.ts";
import type { Action } from "@graffiti/ui/actions";
import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";
import { Group, Stack, Text } from "@mantine/core";
import { CopyIcon, GaugeIcon, HashIcon, PercentIcon } from "@phosphor-icons/react";
import { useCallback, useRef, useState } from "react";
import type { CSSProperties, FocusEvent, KeyboardEvent, ReactElement, ReactNode } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { copyAction } from "../core/actions.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartTip } from "../core/Chart.tsx";
import { formatPercent } from "../core/format.ts";
import { useChartSelection } from "../core/internal/chartState.ts";
import { paintCss } from "../core/paint.ts";
import {
  LIMIT_HEIGHT,
  RING_SIZE,
  limitLayout,
  partsLayout,
  ringLayout,
} from "./internal/meterLayout.ts";
import { limitShare, meterShare, meterState, meterUsed } from "./meters.ts";
import type { LimitMeter, Meter, MeterDatum, MeterPart, MeterShow, PartsMeter } from "./meters.ts";

/**
 * In a card, whose ⋯ switches between percentages and amounts and copies the values, or bare with
 * a label naming the group.
 */
export type MetersProps = ChartCardOrLabel & {
  meters: ReadonlyArray<Meter>;
  /** Rows with their names and values, or small rings for tiles. */
  as?: "rows" | "rings" | undefined;
  /** Whether values first read as percentages or amounts. */
  initialShow?: MeterShow | undefined;
  /** A meter's or a part's own menu items, ahead of Copy: "Show its history". */
  actions?: ((meter: Meter, part: MeterPart | null) => ReadonlyArray<Action>) | undefined;
  /** The selected meter's or part's id, when the caller keeps it; the chart keeps its own otherwise. */
  selected?: string | null | undefined;
  initialSelected?: string | null | undefined;
  onSelect?: ((datum: MeterDatum | null) => void) | undefined;
};

/** The selection every meter in a group shares, so picking one clears the others. */
interface MeterSelection {
  readonly selected: string | null;
  readonly onSelect: (datum: MeterDatum | null) => void;
}

/** How a meter writes its amounts and shares. */
interface MeterWords {
  readonly amount: (meter: Meter, value: number) => string;
  readonly percent: (share: number) => string;
  readonly value: (meter: Meter, show: MeterShow) => string;
}

function meterWords(region: Clock["region"]): MeterWords {
  const numbers = numberFormats(region);
  const amount = (meter: Meter, value: number) =>
    meter.format ? meter.format(value) : numbers.number(value);
  const percent = (share: number) => formatPercent(share, region);
  return {
    amount,
    percent,
    value: (meter, show) =>
      show === "percent"
        ? percent(limitShare(meter, meterUsed(meter)))
        : `${amount(meter, meterUsed(meter))} of ${amount(meter, meter.limit)}`,
  };
}

const NUMBER: CSSProperties = { fontVariantNumeric: "tabular-nums" };

/**
 * How much of something is used against its limit, and the pace it should keep: a line that
 * marks where it nears it and its pace, segments for a limit filled by parts, or small rings for tiles. Each
 * meter's marks draw through the canvas core; its name and numbers stay text people can copy.
 */
export function Meters({
  meters,
  as = "rows",
  initialShow = "percent",
  actions,
  selected,
  initialSelected,
  onSelect,
  ...props
}: MetersProps): ReactElement {
  const named = resolveChartCard(props, { icon: GaugeIcon, color: "blue" });
  const [picked, pick] = useChartSelection(selected, initialSelected);
  const selection: MeterSelection = {
    selected: picked,
    onSelect: (datum) => {
      pick(datum?.id ?? null);
      onSelect?.(datum);
    },
  };
  const clock = useTimeClock();
  const words = meterWords(clock.region);
  const [show, setShow] = useState<MeterShow>(initialShow);
  // The meters are one tab stop: the one last focused takes it, and the arrows move between them.
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = Math.max(
    0,
    meters.findIndex((meter) => meter.id === activeId),
  );
  const group = useRef<HTMLDivElement>(null);
  const charts = () => [
    ...(group.current?.querySelectorAll<HTMLElement>('[aria-roledescription="chart"]') ?? []),
  ];
  const onFocus = (event: FocusEvent<HTMLDivElement>) => {
    const targets: ReadonlyArray<EventTarget> = charts();
    const at = targets.indexOf(event.target);
    if (at !== -1) {
      setActiveId(meters[at]?.id ?? null);
    }
  };
  // Up and down always move between meters, and in rings left and right do too; along a bar of
  // parts, left and right stay with the chart, stepping its parts.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const by =
      event.key === "ArrowDown" || (as === "rings" && event.key === "ArrowRight")
        ? 1
        : event.key === "ArrowUp" || (as === "rings" && event.key === "ArrowLeft")
          ? -1
          : 0;
    const next = charts()[active + by];
    if (by !== 0 && next) {
      event.preventDefault();
      event.stopPropagation();
      next.focus();
    }
  };
  const tabIndex = (index: number) => (index === active ? 0 : -1);
  const body = (
    <div
      ref={group}
      role="group"
      aria-label={named.label}
      onFocus={onFocus}
      onKeyDownCapture={onKeyDown}
    >
      {as === "rings" ? (
        <Group gap="var(--graffiti-section-gap)" wrap="wrap">
          {meters.map((meter, index) => (
            <MeterRing
              key={meter.id}
              meter={meter}
              words={words}
              actions={actions}
              selection={selection}
              tabIndex={tabIndex(index)}
            />
          ))}
        </Group>
      ) : (
        <Stack gap="var(--graffiti-section-gap)">
          {meters.map((meter, index) =>
            meter.kind === "limit" ? (
              <LimitRow
                key={meter.id}
                meter={meter}
                show={show}
                words={words}
                actions={actions}
                selection={selection}
                tabIndex={tabIndex(index)}
              />
            ) : (
              <PartsRow
                key={meter.id}
                meter={meter}
                show={show}
                words={words}
                actions={actions}
                selection={selection}
                tabIndex={tabIndex(index)}
              />
            ),
          )}
        </Stack>
      )}
    </div>
  );
  const cardActions = (): Array<Action> => [
    show === "percent"
      ? { group: "other", label: "Show amounts", icon: HashIcon, onSelect: () => setShow("amount") }
      : {
          group: "other",
          label: "Show percentages",
          icon: PercentIcon,
          onSelect: () => setShow("percent"),
        },
    {
      group: "copy",
      label: "Copy values",
      icon: CopyIcon,
      copy: meters.map((meter) => `${meter.name}\t${words.value(meter, "amount")}`).join("\n"),
    },
  ];
  return (
    <ChartCardOrBare card={named.card} actions={as === "rings" ? undefined : cardActions}>
      {body}
    </ChartCardOrBare>
  );
}

/** A meter's words for screen readers and its tooltip: "62% used, ahead of pace". */
function stateWords(meter: Meter, words: MeterWords): string {
  const share = meterShare(meter);
  const pace = meter.kind === "limit" ? meter.pace : undefined;
  const paced = pace === undefined ? "" : `; even pace is ${words.percent(pace)}`;
  return `${words.percent(share)} used, ${meterState(share, pace).label.toLowerCase()}${paced}`;
}

function meterTip(meter: Meter, words: MeterWords): ChartTip {
  const share = meterShare(meter);
  const pace = meter.kind === "limit" ? meter.pace : undefined;
  const state = meterState(share, pace);
  return {
    label: meter.name,
    items: [
      {
        id: "state",
        label: state.label,
        value: words.percent(share),
        color: paintCss(state.paint),
      },
      ...(pace === undefined
        ? []
        : [{ id: "pace", label: "Even pace", value: words.percent(pace) }]),
    ],
  };
}

/** The menu over a whole meter: its own items, then Copy value. */
function MeterMenu({
  meter,
  words,
  actions,
  children,
}: {
  meter: Meter;
  words: MeterWords;
  actions: MetersProps["actions"];
  children: ReactNode;
}): ReactElement {
  return (
    <ContextMenu
      label={meter.name}
      actions={() => [
        ...(actions?.(meter, null) ?? []),
        meter.kind === "parts"
          ? copyAction(
              "breakdown",
              meter.parts.map((part) => `${part.label}\t${part.value}`).join("\n"),
            )
          : copyAction("value", `${meter.name}: ${words.value(meter, "amount")}`),
      ]}
    >
      {children}
    </ContextMenu>
  );
}

/** A meter's name with its numbers right after it, so they're read together however wide it is. */
function MeterHeading({ name, children }: { name: string; children: ReactNode }): ReactElement {
  return (
    <Group gap="0 8px" align="baseline">
      <Text fz="sm" fw={500}>
        {name}
      </Text>
      {children}
    </Group>
  );
}

const DAY = 24 * 3_600_000;

/** When a limit starts over: the time within a day, the weekday beyond. Nothing until the time is known. */
function ResetsAt({ at }: { at: number }): ReactElement | null {
  const now = useNow();
  const clock = useTimeClock();
  if (now === null) {
    return null;
  }
  return (
    <Text fz="xs" c="dimmed">
      {at - now > DAY
        ? `Resets ${weekdayLabel(at, clock, "long")}`
        : `Resets at ${timeOfDayLabel(at, clock)}`}
    </Text>
  );
}

function LimitRow({
  meter,
  show,
  words,
  actions,
  selection,
  tabIndex,
}: {
  meter: LimitMeter;
  show: MeterShow;
  words: MeterWords;
  actions: MetersProps["actions"];
  selection: MeterSelection;
  tabIndex: 0 | -1;
}): ReactElement {
  const layout = useCallback(() => limitLayout(meter), [meter]);
  return (
    <MeterMenu meter={meter} words={words} actions={actions}>
      <Stack gap={6}>
        <MeterHeading name={meter.name}>
          <Text fz="sm" fw={600} style={NUMBER}>
            {words.value(meter, show)}
          </Text>
          {meter.resetsAt === undefined ? null : <ResetsAt at={meter.resetsAt} />}
        </MeterHeading>
        <Chart<MeterDatum>
          label={meter.name}
          tabIndex={tabIndex}
          summary={stateWords(meter, words)}
          height={LIMIT_HEIGHT}
          x={{ domain: [0, 1] }}
          y={{ domain: [0, LIMIT_HEIGHT] }}
          layout={layout}
          selected={selection.selected}
          onSelect={selection.onSelect}
          describe={() => `${meter.name}: ${stateWords(meter, words)}`}
          tooltip={() => meterTip(meter, words)}
        />
      </Stack>
    </MeterMenu>
  );
}

function PartsRow({
  meter,
  show,
  words,
  actions,
  selection,
  tabIndex,
}: {
  meter: PartsMeter;
  show: MeterShow;
  words: MeterWords;
  actions: MetersProps["actions"];
  selection: MeterSelection;
  tabIndex: 0 | -1;
}): ReactElement {
  const layout = useCallback(() => partsLayout(meter), [meter]);
  const free = Math.max(0, meter.limit - meterUsed(meter));
  const valueOf = (value: number) =>
    show === "percent" ? words.percent(limitShare(meter, value)) : words.amount(meter, value);
  const partWords = (part: MeterPart) =>
    `${part.label}: ${words.amount(meter, part.value)}, ${words.percent(limitShare(meter, part.value))}`;
  return (
    <Stack gap={10}>
      <MeterHeading name={meter.name}>
        <Text fz="sm" fw={600} style={NUMBER}>
          {words.value(meter, show)}
        </Text>
      </MeterHeading>
      <MeterMenu meter={meter} words={words} actions={actions}>
        <Chart<MeterDatum>
          label={meter.name}
          tabIndex={tabIndex}
          summary={`${words.value(meter, "amount")} used: ${meter.parts.map(partWords).join(", ")}; ${words.amount(meter, free)} free.`}
          height={12}
          // A limit of 0 has no width, so its parts fill the track instead.
          x={{ domain: [0, meter.limit > 0 ? meter.limit : Math.max(1, meterUsed(meter))] }}
          y={{ domain: [0, 1] }}
          layout={layout}
          selected={selection.selected}
          onSelect={selection.onSelect}
          describe={(datum) => (datum.part ? partWords(datum.part) : meter.name)}
          tooltip={(datum) =>
            datum.part
              ? {
                  label: datum.part.label,
                  items: [
                    {
                      id: "value",
                      label: words.amount(meter, datum.part.value),
                      value: words.percent(limitShare(meter, datum.part.value)),
                      color: paintCss({ color: datum.part.color }),
                    },
                  ],
                }
              : null
          }
          actions={(datum) =>
            datum.part
              ? [
                  ...(actions?.(meter, datum.part) ?? []),
                  copyAction(
                    "value",
                    `${datum.part.label}: ${words.amount(meter, datum.part.value)}`,
                  ),
                ]
              : []
          }
        />
      </MeterMenu>
      <ChartLegend
        align="start"
        items={[
          ...meter.parts.map((part) => ({
            id: part.id,
            label: part.label,
            color: paintCss({ color: part.color }),
            value: valueOf(part.value),
          })),
          { id: "free", label: "Free", color: paintCss("empty"), value: valueOf(free) },
        ]}
      />
    </Stack>
  );
}

function MeterRing({
  meter,
  words,
  actions,
  selection,
  tabIndex,
}: {
  meter: Meter;
  words: MeterWords;
  actions: MetersProps["actions"];
  selection: MeterSelection;
  tabIndex: 0 | -1;
}): ReactElement {
  const layout = useCallback(() => ringLayout(meter), [meter]);
  return (
    <MeterMenu meter={meter} words={words} actions={actions}>
      <Group gap={10} wrap="nowrap">
        <Chart<MeterDatum>
          label={meter.name}
          tabIndex={tabIndex}
          summary={stateWords(meter, words)}
          width={RING_SIZE}
          height={RING_SIZE}
          x={{ domain: [-1, 1] }}
          y={{ domain: [-1, 1] }}
          layout={layout}
          selected={selection.selected}
          onSelect={selection.onSelect}
          describe={() => `${meter.name}: ${stateWords(meter, words)}`}
          tooltip={() => meterTip(meter, words)}
          style={{ flex: "none", width: RING_SIZE }}
        >
          {() => (
            <Text
              aria-hidden
              fz="var(--graffiti-chart-font-size)"
              fw={600}
              style={{
                ...NUMBER,
                position: "absolute",
                inset: 0,
                display: "grid",
                placeItems: "center",
                pointerEvents: "none",
              }}
            >
              {Math.round(meterShare(meter) * 100)}
            </Text>
          )}
        </Chart>
        <Text fz="sm">{meter.name}</Text>
      </Group>
    </MeterMenu>
  );
}

export type { LimitMeter, Meter, MeterDatum, MeterPart, MeterShow, PartsMeter } from "./meters.ts";
