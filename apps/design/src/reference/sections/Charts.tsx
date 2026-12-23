import { ChartLegend } from "@graffiti/charts/ChartLegend.tsx";
import { paintCss } from "@graffiti/charts/core/paint.ts";
import { BarList } from "@graffiti/charts/svg/BarList.tsx";
import { CalendarHeatmap } from "@graffiti/charts/svg/CalendarHeatmap.tsx";
import { Sparkline } from "@graffiti/charts/svg/Sparkline.tsx";
import { TimeChart } from "@graffiti/charts/svg/TimeChart.tsx";
import type { TimeChartSelection, TimeChartSeries } from "@graffiti/charts/svg/TimeChart.tsx";
import { numberFormats } from "@graffiti/shared/format/format.js";
import {
  dateText,
  firstDayOfWeek,
  timeOfDayLabel,
  timeRangeLabel,
  weekdayLabel,
} from "@graffiti/shared/time/time.ts";
import type { Clock } from "@graffiti/shared/time/time.ts";
import { Placeholder } from "@graffiti/ui/loading/Placeholder";
import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";
import { Button, Group, Paper, Stack, Text } from "@mantine/core";
import { useState } from "react";

import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const STEP = 30 * MINUTE;
const SLOTS = 48;

/** Made-up counts per half hour, the same on every render: a wave with a little noise. */
function wave(scale: number, phase: number) {
  return Array.from({ length: SLOTS }, (_, index) =>
    Math.max(0, Math.round(scale * (1 + Math.sin((index + phase) / 4)) + ((index * 7) % 3) - 1)),
  );
}

const DNS = wave(5, 11);

const SERIES: ReadonlyArray<TimeChartSeries> = [
  { id: "code", label: "Code", color: "grape", values: wave(3, 0) },
  { id: "gate", label: "Salt gates", color: "orange", values: wave(1.5, 5) },
  { id: "dns", label: "DNS", color: "teal", values: DNS },
];

const FIRING: ReadonlyArray<TimeChartSeries> = [
  { id: "firing", label: "Firing", color: "red", values: DNS },
];

/** Made-up tokens two accounts spent each day over two weeks. */
const TOKENS: ReadonlyArray<TimeChartSeries> = [
  { id: "work", label: "Work", color: "blue", values: wave(18_000, 2).slice(0, 14) },
  { id: "personal", label: "Personal", color: "teal", values: wave(7000, 9).slice(0, 14) },
];

function TimeChartDemo({ now }: { now: number }) {
  const from = Math.floor((now - 24 * HOUR) / STEP) * STEP;
  const series = SERIES;
  const [selection, setSelection] = useState<TimeChartSelection | null>(null);
  const clock = useTimeClock();
  const total = (range: TimeChartSelection | null) =>
    series.reduce(
      (sum, each) =>
        sum +
        each.values
          .slice(range?.from ?? 0, range ? range.to + 1 : undefined)
          .reduce((a, b) => a + b, 0),
      0,
    );
  const range = selection
    ? `, ${timeRangeLabel(from + selection.from * STEP, from + (selection.to + 1) * STEP, clock)}`
    : " in the last 24 hours";
  return (
    <>
      <Variant label="stacked series, a marker, and a selection: hover a column, then drag across a few">
        <Group justify="space-between" wrap="nowrap">
          <Text size="sm" fw={500}>
            {total(selection)} changes{range}
          </Text>
          {selection && (
            <Button size="compact-xs" variant="default" onClick={() => setSelection(null)}>
              Clear
            </Button>
          )}
        </Group>
        <TimeChart
          from={from}
          step={STEP}
          series={series}
          markers={[
            { at: from + 30 * STEP + 10 * MINUTE, label: "INCIDENT-1234 raised", color: "red" },
          ]}
          selection={selection}
          onSelect={setSelection}
          label={`${total(null)} changes in the last 24 hours, by half hour`}
        />
      </Variant>
      <Variant label="one series: no legend, and a gray marker">
        <TimeChart
          from={from}
          step={STEP}
          series={FIRING}
          markers={[{ at: from + 12 * STEP, label: "Silence added" }]}
          height={120}
          label="Firing instances in the last 24 hours, by half hour"
        />
      </Variant>
      <Variant label="a day per slot, with values formatted and each series' total in the legend">
        <TimeChart
          from={localMidnight(now) - 13 * 24 * HOUR}
          step={24 * HOUR}
          series={TOKENS}
          format={(value) => numberFormats(clock.region).compact(value)}
          legendTotals
          label="Tokens each account spent in the last 14 days, by day"
        />
      </Variant>
    </>
  );
}

/** The start of today in the reader's clock. */
function localMidnight(now: number) {
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
}

/** Made-up repositories and their commits each half hour over the last day. */
const REPOSITORIES = [
  { name: "namey-mcfakerson/edge-thing", color: "grape", values: wave(2, 3) },
  { name: "namey-mcfakerson/config-pusher", color: "teal", values: wave(4, 9) },
  { name: "namey-mcfakerson/quiet-library", color: "blue", values: wave(0.6, 17) },
] as const;

/** A slot's start on the reader's clock: "Tue 3:30 PM". */
function slotStart(at: number, clock: Clock) {
  return `${weekdayLabel(at, clock)} ${timeOfDayLabel(at, clock)}`;
}

function commits(n: number) {
  return `${n} ${n === 1 ? "commit" : "commits"}`;
}

function SparklineDemo({ now }: { now: number }) {
  const clock = useTimeClock();
  const from = Math.floor((now - 24 * HOUR) / STEP) * STEP;
  const max = Math.max(...REPOSITORIES.flatMap((repository) => repository.values));
  return (
    <Variant label="rows sharing one scale: hover, touch, or tab in and use the arrow keys">
      <Paper withBorder>
        <Stack gap={0}>
          {REPOSITORIES.map((repository) => {
            const total = repository.values.reduce((a, b) => a + b, 0);
            return (
              <Group key={repository.name} gap="md" wrap="nowrap" px="sm" py={8}>
                <Text size="sm" truncate flex={1} miw={0}>
                  {repository.name}
                </Text>
                <Sparkline
                  data={repository.values}
                  color={repository.color}
                  max={max}
                  label={`${commits(total)} in the last 24 hours`}
                  describe={(index) =>
                    `${commits(repository.values[index] ?? 0)} from ${slotStart(from + index * STEP, clock)}`
                  }
                />
                <Text
                  size="sm"
                  c="dimmed"
                  w={40}
                  ta="right"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {total}
                </Text>
              </Group>
            );
          })}
        </Stack>
      </Paper>
    </Variant>
  );
}

const DAY_MS = 24 * HOUR;

/** Made-up busy days over the last half year, shaded 1 to 4, quiet at weekends. */
function heatDays(now: number) {
  const today = Math.floor(now / DAY_MS) * DAY_MS;
  const shades: Record<string, number> = {};
  for (let index = 0; index < 182; index++) {
    const day = today - index * DAY_MS;
    const weekday = new Date(day).getUTCDay();
    const shade = weekday === 0 || weekday === 6 ? 0 : (index * 7 + weekday * 3) % 5;
    if (shade > 0) {
      shades[new Date(day).toISOString().slice(0, 10)] = shade;
    }
  }
  return {
    shades,
    start: new Date(today - 181 * DAY_MS).toISOString().slice(0, 10),
    end: new Date(today).toISOString().slice(0, 10),
  };
}

function HeatmapDemo({ now }: { now: number }) {
  const clock = useTimeClock();
  // The days are UTC calendar days, so they're written in UTC whatever the reader's zone.
  const dayClock = { ...clock, timeZone: "UTC" };
  const { shades, start, end } = heatDays(now);
  return (
    <Variant label="half a year of days, shaded 1 to 4 by quartile: hover a day">
      <CalendarHeatmap
        label="Busy days over half a year"
        start={start}
        end={end}
        firstDayOfWeek={firstDayOfWeek(clock.region)}
        fill={(date) => {
          const shade = shades[date];
          return shade === undefined ? undefined : paintCss({ heat: shade / 4 });
        }}
        tooltip={(date) => {
          const shade = shades[date];
          return `${shade ? `Shade ${shade}` : "Nothing"} on ${dateText(Date.parse(`${date}T00:00:00Z`), dayClock)}`;
        }}
      />
    </Variant>
  );
}

/** Made-up alerts firing in each region, largest first. */
const REGIONS = [
  { name: "Western Europe", value: 42 },
  { name: "Eastern North America", value: 27 },
  { name: "Southeast Asia", value: 11 },
  { name: "Oceania", value: 3 },
];

export function Charts() {
  const now = useNow();
  return (
    <>
      <SectionHeader
        title="Charts"
        description="Graffiti’s own charts, drawn as SVG from the theme’s colors, spacing, and motion. Never draw a chart by hand: use one of these, or grow a new one from their scales, axes, and tooltip in @graffiti/charts."
      />
      <Entry
        name="TimeChart"
        from="@graffiti/charts/svg/TimeChart.tsx"
        purpose="Counts over a window of time, as columns stacked by series. Each series takes a ToolColor from its registry (a kind, a service, a feed source), never a hex. The tooltip lists every series at a slot, zeros included. Two or more series get a legend under the plot in stack order, and markers are a line with their name on top: dashed gray by default, or solid in a color that matches the same moment elsewhere on the page. The format prop sets how counts read on the axis and in the tooltip, and legendTotals puts each series’ total for the window beside its name, for a chart whose totals matter while nothing is hovered. With onSelect, a drag or a click selects slots and clicking the selection again clears it: narrow what the page lists, and keep the axis on the whole window. It draws its empty grid until the browser has measured its width, and the same grid inside a Placeholder while its series are undefined."
      >
        {now === null ? null : <TimeChartDemo now={now} />}
        <Variant label="Loading, inside a Placeholder: series undefined">
          <Placeholder>
            <TimeChart
              from={0}
              step={STEP}
              series={undefined}
              label="Changes in the last 24 hours, by half hour"
            />
          </Placeholder>
        </Variant>
      </Entry>
      <Entry
        name="Sparkline"
        from="@graffiti/charts/svg/Sparkline.tsx"
        purpose="A small trend line beside a row’s words, from zero, with no axes or grid. Hover, touch, or focus it and arrow through: a crosshair and dot mark the nearest point, a label says its value and when (describe), and screen readers hear the same. Rows in a list pass one max so they compare. The label opens toward the middle of the line, so it never covers the row’s name or count. Put the total beside it, not in it. It renders on the server."
      >
        {now === null ? null : <SparklineDemo now={now} />}
      </Entry>
      <Entry
        name="CalendarHeatmap"
        from="@graffiti/charts/svg/CalendarHeatmap.tsx"
        purpose="Days in a calendar grid, a column per week from the reader’s first day, shaded by amount. fill returns each day’s color: a step on the heat scale, paintCss({ heat }), for a day’s shade from 1 to 4 (quartiles of the busy days, so one huge day doesn’t wash out the rest), or undefined for a day with nothing. Say what happened in the tooltip. To color each day by where the work was, as a profile’s Activity does, return that color instead and name the colors in a ChartLegend. It renders on the server."
      >
        {now === null ? null : <HeatmapDemo now={now} />}
      </Entry>
      <Entry
        name="BarList"
        from="@graffiti/charts/svg/BarList.tsx"
        purpose="Things ranked by a count, one bar each in a tint of a ToolColor, as long as its share of the largest, with its name on the bar and its count beside it. Sort the items largest first. labels heads the two columns."
      >
        <Variant label="alerts by region">
          <BarList
            items={REGIONS}
            color="red"
            barHeight={28}
            labels={{ name: "Region", value: "Alerts" }}
          />
        </Variant>
      </Entry>
      <Entry
        name="ChartLegend"
        from="@graffiti/charts/ChartLegend.tsx"
        wide
        purpose="What each color in a chart stands for: a swatch and a dimmed name per item, in the order given, wrapping on a phone. TimeChart draws its own from its series; anything else drawn in several colors, like a heatmap colored by source, passes items with the same colors. It’s centered unless align is start, for a plot that starts at the left. Given hidden and onToggle, each item hides its series on click, and Alt-click shows only that one."
      >
        <Variant label="centered, under a chart that fills its width">
          <ChartLegend
            items={[
              { id: "code", label: "Code", color: "grape" },
              { id: "config", label: "Configuration", color: "orange" },
              { id: "dns", label: "DNS", color: "teal" },
            ]}
          />
        </Variant>
        <Variant label="at the start, under a heatmap colored by source">
          <ChartLegend
            align="start"
            items={[
              { id: "github", label: "GitHub", color: "plum" },
              { id: "gitlab", label: "GitLab", color: "orange" },
            ]}
          />
        </Variant>
        <Variant label="toggling series, with 5xx hidden">
          <LegendToggleDemo />
        </Variant>
      </Entry>
    </>
  );
}

function LegendToggleDemo() {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set(["5xx"]));
  return (
    <ChartLegend
      align="start"
      hidden={hidden}
      onToggle={setHidden}
      items={[
        { id: "2xx", label: "2xx", color: "var(--graffiti-chart-ok)" },
        { id: "4xx", label: "4xx", color: "yellow" },
        { id: "5xx", label: "5xx", color: "var(--graffiti-chart-error)" },
      ]}
    />
  );
}
