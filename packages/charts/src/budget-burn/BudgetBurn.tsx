import { dateText, timeOfDayLabel, wallClock } from "@graffiti/shared/time/time.ts";
import type { Clock } from "@graffiti/shared/time/time.ts";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Group, Stack, Text } from "@mantine/core";
import { HourglassMediumIcon, SirenIcon } from "@phosphor-icons/react";
import { useCallback } from "react";
import type { CSSProperties, ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import type { ChartTooltipItem } from "../ChartTooltip.tsx";
import { zoomToAction } from "../core/actions.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartPointer } from "../core/Chart.tsx";
import { formatPercent, formatTimes } from "../core/format.ts";
import { useChartSelection } from "../core/internal/chartState.ts";
import { crosshairMark } from "../core/internal/crosshair.ts";
import { useChartLink } from "../core/link.tsx";
import { timeLink } from "../core/link.tsx";
import { paintCss } from "../core/paint.ts";
import type { ChartColor } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import { useScopedTimeView } from "../core/time.tsx";
import type { TimeRange } from "../core/time.tsx";
import { TimeAxis } from "../core/TimeAxis.tsx";
import { TimeScope } from "../core/TimeScope.tsx";
import {
  bandUse,
  behindPace,
  budgetForecast,
  budgetPace,
  burnLevel,
  runsAbove,
  sampleAt,
} from "./budget.ts";
import type { BudgetBand, BudgetBurnSample, BudgetMode, BudgetSample } from "./budget.ts";

export type { BudgetBand, BudgetBurnSample, BudgetMode, BudgetSample } from "./budget.ts";

/**
 * What a mark on the plot is: one of the caller's bands, or a moment along the line. Each `id` is
 * what `selected` takes: `band:<id>` or `moment:<at>`.
 */
export type BudgetBurnDatum =
  | { readonly kind: "band"; readonly id: string; readonly band: BudgetBand }
  | { readonly kind: "moment"; readonly id: string; readonly at: number };
type BudgetDatum = BudgetBurnDatum;

const MINUTE = 60_000;
/** The most moments the forecast after now offers, however long the window runs. */
const MOMENTS_AHEAD = 240;
/** Room above and below the plot's 0% and 100%, so the line and its dots aren't cut off. */
const PAD = 8;
const STRIP = 76;
const STRIP_PAD = 4;
const GUTTER = 34;
const AXIS = 22;
const FAST_BURN = 14.4;

const LABEL: CSSProperties = {
  position: "absolute",
  whiteSpace: "nowrap",
  fontSize: "var(--graffiti-chart-font-size)",
  lineHeight: "13px",
  pointerEvents: "none",
  userSelect: "none",
};

/** A ring of the card behind a label, so it reads over the lines. */
const HALO = [
  [1.5, 0],
  [-1.5, 0],
  [0, 1.5],
  [0, -1.5],
  [1, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
]
  .map(([x, y]) => `${x}px ${y}px 0 var(--graffiti-chart-panel)`)
  .join(", ");

export type BudgetBurnProps = ChartCardOrLabel & {
  mode: BudgetMode;
  /** The budget's window: a month for an availability target, a week for a usage limit. */
  window: TimeRange;
  /** The share left or used, in time order, up to now. */
  samples: ReadonlyArray<BudgetSample>;
  /** How fast the share moves per millisecond from now, for the forecast. */
  slope: number;
  color: ChartColor;
  /** Stretches that spent budget, shaded behind the line and selectable. */
  bands?: ReadonlyArray<BudgetBand> | undefined;
  /** Burn rates over the last hour and six, drawn in a strip under the plot with a legend. */
  burn?: ReadonlyArray<BudgetBurnSample> | undefined;
  /** Draws the forecast from now; on by default. */
  forecast?: boolean | undefined;
  height?: number | undefined;
  /** Draws the time axis over the plot; leave it off under a shared `TimeAxis`. */
  axis?: boolean | undefined;
  /** A band's or a moment's own items, before Zoom to this. */
  actions?: ((datum: BudgetBurnDatum) => ReadonlyArray<Action>) | undefined;
  /** The menu over the chart, also in its card's ⋯. */
  chartActions?: (() => ReadonlyArray<Action>) | undefined;
  /** The selected mark's id, when the caller keeps it; the chart keeps its own otherwise. */
  selected?: string | null | undefined;
  initialSelected?: string | null | undefined;
  onSelect?: ((datum: BudgetBurnDatum | null) => void) | undefined;
};

/**
 * What's left of a budget against the even pace that would spend it exactly by the window's end,
 * or what's used of a limit against the pace to its reset, with a forecast from now at the
 * current rate. Bands mark what spent it, and an optional strip shows burn rates. It joins the
 * `TimeSync` around it, or keeps its own.
 */
export function BudgetBurn(props: BudgetBurnProps): ReactElement {
  return (
    <TimeScope full={props.window}>
      <BudgetBody {...props} />
    </TimeScope>
  );
}

/** Nothing, as one value, so a default keeps what depends on it from rerunning. */
const NO_BANDS: ReadonlyArray<BudgetBand> = [];

function BudgetBody({
  mode,
  window,
  samples,
  slope,
  color,
  bands = NO_BANDS,
  burn,
  forecast = true,
  height = 200,
  axis = true,
  actions: datumActions,
  chartActions,
  ...props
}: BudgetBurnProps): ReactElement {
  const named = resolveChartCard(props, { icon: HourglassMediumIcon, color: "orange" });
  const clock = useTimeClock();
  const percent = (share: number) => formatPercent(share, clock.region);
  const times = (rate: number) => formatTimes(rate, clock.region);
  const time = useScopedTimeView();
  const shared = useChartLink();
  const [selectedMark, setOwnSelected] = useChartSelection(props.selected, props.initialSelected);
  const last = samples.at(-1);
  const now = last?.at ?? window.from;
  const value = last?.value ?? (mode === "remaining" ? 1 : 0);
  const end = budgetForecast(mode, window, now, value, slope);
  const behind = behindPace(mode, window, now, value);
  const pad = PAD / Math.max(1, height - PAD * 2);
  const linkedId = shared.selected?.kind === "event" ? shared.selected.id : null;
  // The band picked here, or else the one a linked chart picked while nothing is picked here.
  const selected = bands.find((band) =>
    selectedMark === null ? band.id === linkedId : `band:${band.id}` === selectedMark,
  );
  const when = (at: number) => `${dateText(at, clock)}, ${timeOfDayLabel(at, clock)}`;
  const valueWords = mode === "remaining" ? "Budget left" : "Used";

  const layout = useCallback(
    (_frame: ChartFrame): ReadonlyArray<ChartMark<BudgetDatum>> => {
      const marks: Array<ChartMark<BudgetDatum>> = [];
      // A moment for every sample and for steps after now, so a tooltip and the keys can read
      // the line anywhere. Ahead of now they step at the samples' pace, but never more than
      // MOMENTS_AHEAD of them, so a lone sample in a month's window doesn't make one a minute.
      const step = Math.max(MINUTE, (samples[1]?.at ?? now + MINUTE) - (samples[0]?.at ?? now));
      const ahead = Math.max(step, (window.to - now) / MOMENTS_AHEAD);
      const moments = samples.map((sample) => sample.at);
      for (let at = now + ahead; at < window.to; at += ahead) {
        moments.push(at);
      }
      marks.push(
        crosshairMark<BudgetDatum>({
          steps: moments.map((at) => ({
            at,
            id: `moment:${at}`,
            datum: { kind: "moment", id: `moment:${at}`, at },
          })),
          y: [-pad, 1 + pad],
        }),
      );
      for (const at of [0, 0.25, 0.5, 0.75, 1]) {
        marks.push({ kind: "rule", axis: "y", at, stroke: "grid", layer: "back" });
      }
      for (const band of bands) {
        marks.push({
          kind: "rect",
          id: `band:${band.id}`,
          datum: { kind: "band", id: `band:${band.id}`, band },
          x: band.from,
          w: band.to - band.from,
          y: -pad,
          h: 1 + pad * 2,
          minWidth: 2,
          fill: { color: band.color, part: "fill" },
          opacity: 0.55,
          layer: "back",
        });
      }
      const line = samples.map((sample) => [sample.at, sample.value] as const);
      marks.push(
        {
          kind: "path",
          points: [
            [window.from, budgetPace(mode, window, window.from)],
            [window.to, budgetPace(mode, window, window.to)],
          ],
          stroke: "axis",
          lineWidth: 1.25,
          dash: [4, 4],
        },
        {
          kind: "path",
          points: line,
          curve: "monotone",
          close: { baseline: 0 },
          fill: { color, part: "fill" },
          opacity: 0.4,
        },
        { kind: "path", points: line, curve: "monotone", stroke: { color }, lineWidth: 2 },
      );
      if (forecast) {
        marks.push({
          kind: "path",
          points: [
            [now, value],
            [end.at, end.value],
          ],
          stroke: { color },
          lineWidth: 2,
          dash: [2, 4],
          opacity: 0.7,
        });
        if (end.runsOut) {
          marks.push({
            kind: "point",
            x: end.at,
            y: end.value,
            r: 4,
            fill: "error",
            layer: "front",
          });
        }
      }
      marks.push({
        kind: "point",
        x: now,
        y: value,
        r: 4.5,
        fill: behind ? "error" : "ok",
        stroke: "panel",
        lineWidth: 2,
        layer: "front",
      });
      return marks;
    },
    [
      samples,
      bands,
      mode,
      window,
      color,
      forecast,
      now,
      value,
      end.at,
      end.value,
      end.runsOut,
      behind,
      pad,
    ],
  );

  const momentItems = (at: number): Array<ChartTooltipItem> => {
    const pace = { id: "pace", label: "Pace", value: percent(budgetPace(mode, window, at)) };
    if (at > now) {
      const ahead = Math.min(1, Math.max(0, value + slope * (at - now)));
      return [
        { id: "value", label: "Forecast", value: percent(ahead), color: paintCss({ color }) },
        pace,
      ];
    }
    const items: Array<ChartTooltipItem> = [
      {
        id: "value",
        label: valueWords,
        value: percent(sampleAt(samples, at)?.value ?? value),
        color: paintCss({ color }),
      },
      pace,
    ];
    const rate = burn ? sampleAt(burn, at) : undefined;
    if (rate) {
      items.push(
        {
          id: "hour",
          label: "Burn, last hour",
          value: times(rate.hour),
          color: paintCss({ color: "orange" }),
        },
        {
          id: "six",
          label: "Burn, six hours",
          value: times(rate.sixHours),
          color: paintCss({ color: "blue" }),
        },
      );
    }
    return items;
  };

  const describe = (datum: BudgetDatum) => {
    if (datum.kind === "band") {
      return `${datum.band.title}, used ${percent(bandUse(samples, datum.band))} of the budget`;
    }
    const [first, pace] = momentItems(datum.at);
    return `${when(datum.at)}, ${first?.label ?? ""} ${first?.value ?? ""}, pace ${pace?.value ?? ""}`;
  };

  const tooltip = (datum: BudgetDatum, under: ChartPointer | null) => {
    if (datum.kind === "moment") {
      return { label: when(datum.at), items: momentItems(datum.at) };
    }
    // Over a band, the moment under the pointer, with what the band spent.
    const at = under?.x ?? datum.band.from;
    return {
      label: when(at),
      items: [
        ...momentItems(at),
        {
          id: "band",
          label: datum.band.title,
          value: percent(bandUse(samples, datum.band)),
          icon: SirenIcon,
          color: paintCss({ color: datum.band.color, part: "line" }),
        },
      ],
    };
  };

  const actions = (datum: BudgetDatum): ReadonlyArray<Action> => {
    const own = datumActions?.(datum) ?? [];
    if (datum.kind === "band") {
      const { band } = datum;
      const room = (band.to - band.from) * 0.08;
      return [
        ...own,
        zoomToAction(() => time.setView({ from: band.from - room, to: band.to + room })),
      ];
    }
    const day = startOfDay(datum.at, clock);
    return [
      ...own,
      zoomToAction(
        () => time.setView({ from: day, to: day + 24 * 60 * MINUTE }),
        "Zoom to this day",
      ),
    ];
  };

  const summary =
    mode === "remaining"
      ? `${percent(value)} of the budget left at ${when(now)}, against a pace of ${percent(budgetPace(mode, window, now))}; at this rate ${end.runsOut ? `it runs out ${when(end.at)}` : `${percent(Math.max(0, end.value))} is left at the end`}.`
      : `${percent(value)} used at ${when(now)}, against a pace of ${percent(budgetPace(mode, window, now))}; at this rate ${end.runsOut ? `it runs out ${when(end.at)}` : `${percent(Math.min(1, end.value))} is used by the reset`}.`;

  const pin = (datum: BudgetDatum | null) => {
    const band = datum?.kind === "band" ? datum.band : null;
    setOwnSelected(datum?.kind === "band" ? datum.id : null);
    time.setSelection(band ? { from: band.from, to: band.to } : null);
    props.onSelect?.(datum);
  };

  return (
    <ChartCardOrBare card={named.card} actions={chartActions}>
      <Stack gap="var(--graffiti-section-heading-gap)">
        <Group gap={8} wrap="nowrap" align="flex-start">
          <PercentGutter height={height} top={axis ? AXIS : 0} />
          <Stack gap={8} style={{ flex: 1, minWidth: 0 }}>
            <Stack gap={0}>
              {axis ? <TimeAxis height={AXIS} /> : null}
              <Chart<BudgetDatum>
                label={named.label}
                summary={summary}
                height={height}
                x={{
                  domain: [window.from, window.to],
                  spec: { type: "time" },
                  zoom: true,
                  grid: true,
                }}
                y={{ domain: [-pad, 1 + pad] }}
                layout={layout}
                describe={describe}
                tooltip={tooltip}
                actions={actions}
                chartActions={chartActions}
                link={(datum) =>
                  datum.kind === "band"
                    ? {
                        kind: "event",
                        id: datum.band.id,
                        label: datum.band.title,
                        range: { from: datum.band.from, to: datum.band.to },
                      }
                    : timeLink(when(datum.at), datum.at)
                }
                selected={selected ? `band:${selected.id}` : selectedMark}
                onSelect={pin}
                onActivate={(datum) => {
                  if (datum.kind === "band") {
                    const room = (datum.band.to - datum.band.from) * 0.08;
                    time.setView({ from: datum.band.from - room, to: datum.band.to + room });
                  }
                }}
              >
                {(t) =>
                  forecast && end.runsOut ? (
                    <span
                      style={{
                        ...LABEL,
                        left: t.x(end.at) - 8,
                        top: t.y(end.value) + (mode === "remaining" ? -21 : 5),
                        transform: "translateX(-100%)",
                        color: paintCss("error"),
                        fontWeight: 600,
                        textShadow: HALO,
                      }}
                    >
                      Runs out
                    </span>
                  ) : null
                }
              </Chart>
            </Stack>
            {burn ? <BurnStrip burn={burn} window={window} when={when} times={times} /> : null}
          </Stack>
        </Group>
        {burn ? (
          <Group gap={16} justify="space-between" wrap="wrap">
            <ChartLegend
              align="start"
              items={[
                { id: "value", label: valueWords, color: paintCss({ color }) },
                { id: "pace", label: "Pace", color: paintCss("axis") },
                { id: "hour", label: "Burn, last hour", color: paintCss({ color: "orange" }) },
                { id: "six", label: "Burn, six hours", color: paintCss({ color: "blue" }) },
              ]}
            />
            {selected ? (
              <Group gap={6} wrap="nowrap">
                <SirenIcon
                  size={14}
                  color={paintCss({ color: selected.color, part: "line" })}
                  weight="bold"
                />
                <Text fz="xs">
                  {selected.title} used <b>{percent(bandUse(samples, selected))}</b> of the budget
                </Text>
              </Group>
            ) : null}
          </Group>
        ) : null}
      </Stack>
    </ChartCardOrBare>
  );
}

/** Percent labels beside the plot, at the heights of its gridlines. */
function PercentGutter({ height, top }: { height: number; top: number }): ReactElement {
  return (
    <Box
      aria-hidden
      style={{ position: "relative", width: GUTTER, flex: "none", height: height + top }}
    >
      {[0, 0.5, 1].map((share) => (
        <Text
          key={share}
          component="span"
          c="dimmed"
          style={{
            ...LABEL,
            right: 0,
            top: top + PAD + (1 - share) * (height - PAD * 2) - 7,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {share * 100}%
        </Text>
      ))}
    </Box>
  );
}

/** How fast the budget is going, over the last hour and the last six, against 1× and fast burn. */
function BurnStrip({
  burn,
  window,
  when,
  times,
}: {
  burn: ReadonlyArray<BudgetBurnSample>;
  window: TimeRange;
  when: (at: number) => string;
  times: (rate: number) => string;
}): ReactElement {
  const pad = STRIP_PAD / (STRIP - STRIP_PAD * 2);
  const layout = useCallback(
    (_frame: ChartFrame): ReadonlyArray<ChartMark<BudgetBurnSample>> => {
      const hour = burn.map((sample) => [sample.at, burnLevel(sample.hour)] as const);
      const six = burn.map((sample) => [sample.at, burnLevel(sample.sixHours)] as const);
      const fast = burnLevel(FAST_BURN);
      // The pointer and the keys read both rates at the nearest sample.
      const moments = crosshairMark<BudgetBurnSample>({
        steps: burn.map((sample) => ({ at: sample.at, id: `burn:${sample.at}`, datum: sample })),
        y: [-pad, 1 + pad],
      });
      return [
        moments,
        { kind: "rule", axis: "y", at: burnLevel(1), stroke: "axis", dash: [1, 3], layer: "back" },
        { kind: "rule", axis: "y", at: fast, stroke: "error", dash: [4, 3], layer: "back" },
        ...runsAbove(hour, fast).map((points): ChartMark<BudgetBurnSample> => ({
          kind: "path",
          points,
          close: { baseline: fast },
          fill: { color: "red", part: "fill" },
          layer: "back",
        })),
        { kind: "path", points: six, stroke: { color: "blue" }, lineWidth: 1.5 },
        { kind: "path", points: hour, stroke: { color: "orange" }, lineWidth: 1.5 },
      ];
    },
    [burn, pad],
  );
  const peak = burn.reduce<BudgetBurnSample | undefined>(
    (best, sample) => (best && best.hour >= sample.hour ? best : sample),
    undefined,
  );
  return (
    <Chart<BudgetBurnSample>
      label="Burn rate, over the last hour and the last six"
      summary={
        peak
          ? `Burn over the last hour peaked at ${times(peak.hour)} at ${when(peak.at)}; ${FAST_BURN}× is fast burn.`
          : undefined
      }
      height={STRIP}
      x={{ domain: [window.from, window.to], spec: { type: "time" }, zoom: true, grid: true }}
      y={{ domain: [-pad, 1 + pad] }}
      layout={layout}
      describe={(sample) =>
        `${when(sample.at)}: ${times(sample.hour)} over the last hour, ${times(sample.sixHours)} over six hours`
      }
      selected={null}
    >
      {(t) => (
        <>
          <span
            style={{
              ...LABEL,
              right: 4,
              top: t.y(burnLevel(FAST_BURN)) - 19,
              color: paintCss("error"),
            }}
          >
            Fast burn {FAST_BURN}×
          </span>
          <span
            style={{ ...LABEL, right: 4, top: t.y(burnLevel(1)) - 19, color: paintCss("axis") }}
          >
            1×
          </span>
        </>
      )}
    </Chart>
  );
}

/** The start of the reader's day around `at`. */
function startOfDay(at: number, clock: Clock): number {
  const wall = wallClock(at, clock.timeZone);
  return at - (at % MINUTE) - wall.minutes * MINUTE;
}
