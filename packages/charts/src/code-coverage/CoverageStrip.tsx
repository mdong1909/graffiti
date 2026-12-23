import { numberFormats } from "@graffiti/shared/format/format.js";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { ShieldCheckIcon } from "@phosphor-icons/react";
import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { copyAction } from "../core/actions.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartTip } from "../core/Chart.tsx";
import { formatPercent } from "../core/format.ts";
import { paintCss } from "../core/paint.ts";
import type { ChartPaint } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import {
  COVERAGE_TOKENS,
  coverageRuns,
  coverageTotals,
  joinRuns,
  lineNumbers,
  uncoveredRanges,
} from "./coverage.ts";
import type { CoverageLine, CoverageRun, CoverageState, CoverageTotals } from "./coverage.ts";

export type { CoverageLine, CoverageRun, CoverageState } from "./coverage.ts";

/** How wide a run is drawn, in pixels, at most: a long file's lines share runs this wide. */
const RUN_WIDTH = 3;

/** What each state is called in tooltips and legends. */
export const COVERAGE_WORDS: Record<CoverageState, string> = {
  covered: "Covered",
  partial: "Partly covered",
  missed: "Missed",
};

/** A state's paint: green, amber, and red from the theme's chart tokens. */
export function coveragePaint(state: CoverageState | null): ChartPaint {
  return state ? COVERAGE_TOKENS[state] : "empty";
}

/** "Line 4" or "Lines 4–9". */
export function lineRangeLabel(from: number, to: number): string {
  return `${from === to ? "Line" : "Lines"} ${lineNumbers(from, to)}`;
}

/** A file's lines not fully covered as one string, for Copy: "4, 5–6, 10". */
export function uncoveredText(lines: ReadonlyArray<CoverageLine>): string {
  return uncoveredRanges(lines)
    .map((range) => lineNumbers(range.from, range.to))
    .join(", ");
}

/** "86% of 140 lines covered; 14 missed and 3 partly covered, in 6 places." */
export function coverageSentence(
  totals: CoverageTotals,
  places: number,
  count: (value: number) => string,
  percent: (share: number) => string,
): string {
  if (totals.relevant === 0) {
    return "No lines of code to cover.";
  }
  const head = `${percent(totals.share)} of ${count(totals.relevant)} lines covered`;
  if (places === 0) {
    return `${head}.`;
  }
  const gaps = [
    totals.missed > 0 ? `${count(totals.missed)} missed` : null,
    totals.partial > 0 ? `${count(totals.partial)} partly covered` : null,
  ].filter((part) => part !== null);
  return `${head}; ${gaps.join(" and ")}, in ${count(places)} ${places === 1 ? "place" : "places"}.`;
}

interface CoverageStripOwnProps {
  lines: ReadonlyArray<CoverageLine>;
  /** How many lines the file has, measured or not. */
  lineCount: number;
  /** 8px by default, to sit in a list's row; taller beside a code view. */
  height?: number | undefined;
  /** A fixed width, for a column in a list; it fills its parent otherwise. */
  width?: number | undefined;
  /** The selected run's id (its first line), when the caller keeps it; the strip keeps its own otherwise. */
  selected?: string | null | undefined;
  /** The run selected to start with, when the strip keeps its own selection. */
  initialSelected?: string | null | undefined;
  /** Told the clicked run, or null when the selection clears; `firstUncoveredLine` is where it should go. */
  onSelect?: ((run: CoverageRun | null) => void) | undefined;
  /** The app's own items for a run's menu, like Open the file at its first line not covered. */
  actions?: ((run: CoverageRun) => ReadonlyArray<Action>) | undefined;
}

/**
 * A strip's props: `label` names the file (its path) to screen readers and in Copy, and `card`
 * draws the strip in a card of its own, which a strip in a list's row leaves out.
 */
export type CoverageStripProps = CoverageStripOwnProps & ChartCardOrLabel;

/**
 * A file's coverage as one thin strip, top of the file at the left: each run of lines as bad as
 * the worst line in it, so one missed line shows in a file of thousands. Small enough for a row in
 * a list of files; beside a code view, `onSelect` scrolls it to the run.
 */
export function CoverageStrip(props: CoverageStripProps): ReactElement {
  const { lines, lineCount, height = 8, width, actions } = props;
  const named = resolveChartCard(props, { icon: ShieldCheckIcon, color: "green" });
  const label = named.label;
  const clock = useTimeClock();
  const numbers = numberFormats(clock.region);
  const count = (value: number) => numbers.number(value);
  const percent = (share: number) => formatPercent(share, clock.region);
  const totals = useMemo(() => coverageTotals(lines), [lines]);
  const ranges = useMemo(() => uncoveredRanges(lines), [lines]);
  const layout = useCallback(
    (frame: ChartFrame): ReadonlyArray<ChartMark<CoverageRun>> =>
      joinRuns(coverageRuns(lines, lineCount, frame.width / RUN_WIDTH)).map((run) => ({
        kind: "rect",
        id: run.id,
        datum: run,
        x: run.from - 1,
        y: 0,
        w: run.to - run.from + 1,
        h: 1,
        fill: coveragePaint(run.state),
        fades: false,
      })),
    [lines, lineCount],
  );
  const describeRun = (run: CoverageRun) => {
    const parts = [
      run.missed > 0 ? `${count(run.missed)} missed` : null,
      run.partial > 0 ? `${count(run.partial)} partly covered` : null,
      run.covered > 0 ? `${count(run.covered)} covered` : null,
    ].filter((part) => part !== null);
    return `${lineRangeLabel(run.from, run.to)}: ${parts.length > 0 ? parts.join(", ") : "not code"}`;
  };
  const tooltip = (run: CoverageRun): ChartTip => ({
    label: lineRangeLabel(run.from, run.to),
    items: run.state
      ? (["missed", "partial", "covered"] as const).flatMap((state) =>
          run[state] > 0
            ? [
                {
                  id: state,
                  label: COVERAGE_WORDS[state],
                  value: `${count(run[state])} ${run[state] === 1 ? "line" : "lines"}`,
                  color: paintCss(coveragePaint(state)),
                },
              ]
            : [],
        )
      : [{ id: "none", label: "Not code", note: "Blank lines, comments, and types" }],
  });
  const runActions = (run: CoverageRun): ReadonlyArray<Action> => [
    ...(actions?.(run) ?? []),
    copyAction("line numbers", lineNumbers(run.from, run.to)),
  ];
  const uncovered = uncoveredText(lines);
  const chartActions = () =>
    uncovered ? [copyAction("lines not covered", `${label}: ${uncovered}`)] : [];
  return (
    <ChartCardOrBare card={named.card} actions={chartActions}>
      <Chart<CoverageRun>
        label={`${label} coverage`}
        summary={coverageSentence(totals, ranges.length, count, percent)}
        height={height}
        width={width}
        x={{ domain: [0, Math.max(1, lineCount)] }}
        y={{ domain: [0, 1] }}
        layout={layout}
        selected={props.selected}
        initialSelected={props.initialSelected}
        onSelect={props.onSelect}
        describe={describeRun}
        tooltip={tooltip}
        actions={runActions}
        chartActions={chartActions}
        // Enter has selected the run already, and a strip has nothing to zoom into.
        onActivate={() => {}}
      />
    </ChartCardOrBare>
  );
}
