import { numberFormats } from "@graffiti/shared/format/format.js";
import { dateText } from "@graffiti/shared/time/time.ts";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Group, Text } from "@mantine/core";
import {
  GridFourIcon,
  HashIcon,
  PercentIcon,
  RowsIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardMark, ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { copyAction } from "../core/actions.ts";
import { useElementWidth } from "../core/canvas.ts";
import { ChartRows } from "../core/ChartRows.tsx";
import type { ChartRowsLayout } from "../core/ChartRows.tsx";
import { formatCount } from "../core/format.ts";
import { inkOn, paintCss } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import { valueExtent } from "../scale.ts";
import { cohortAverages, cohortPeriods, cohortShades, cohortValue } from "./cohort.ts";
import type { Cohort, CohortShading, CohortShow } from "./cohort.ts";

export type { Cohort, CohortShading, CohortShow } from "./cohort.ts";

/**
 * A cell, as `onSelect` and `actions` hand it back: its cohort (null on the average row), its
 * period, and its values. Its `id` is the cohort's id and the period, `"2026-w01:3"`, or
 * `"average:3"` on the average row, so `selected={cell.id}` finds it again.
 */
export interface CohortCell {
  readonly id: string;
  readonly cohort: Cohort | null;
  readonly period: number;
  /** A share from 0 to 1 when showing percentages, else a count. */
  readonly value: number;
  /** The count behind it, and what it's a share of; the average row's are totals. */
  readonly count: number;
  readonly of: number;
}

/** A row of the table: the period headings, the average, or a cohort. */
type CohortRow =
  | { readonly kind: "header" }
  | { readonly kind: "average" }
  | { readonly kind: "cohort"; readonly index: number };

export type CohortTableProps = ChartCardOrLabel & {
  /** The cohorts, oldest first, so the periods still to come make a triangle at the bottom right. */
  cohorts: ReadonlyArray<Cohort>;
  /** What a cohort is made of, in words: "user", "team". */
  noun?: string | undefined;
  /** What a period is, in words: "week", "month". */
  period?: string | undefined;
  /** How cells start out: shares of each cohort, or counts; the menu switches. */
  initialShow?: CohortShow | undefined;
  /** What shading starts out comparing: each row, or the whole table; the menu switches. */
  initialShading?: CohortShading | undefined;
  /** A cell's own menu items, ahead of Copy: "Open these users" for its cohort. */
  actions?: ((cell: CohortCell) => ReadonlyArray<Action>) | undefined;
  /** The selected cell's id, compared with the average under the table, when you keep it. */
  selected?: string | null | undefined;
  /** The cell selected to start with, when the chart keeps its own selection. */
  initialSelected?: string | null | undefined;
  onSelect?: ((cell: CohortCell | null) => void) | undefined;
  /** The tallest the period headings and the rows grow before the rows scroll, 560 by default. */
  maxHeight?: number | undefined;
};

const COHORT_MARK: ChartCardMark = { icon: UsersThreeIcon, color: "teal" };
const ROW = 26;
const NAMES = 176;
const PHONE_NAMES = 104;
const PHONE = 560;
const MAX_CELL = 60;
/** The narrowest cell before the table stops following the page; zoom reaches the rest. */
const MIN_CELL = 16;
/** The narrowest cell that shows its value. */
const LABELED_CELL = 34;
const RADIUS = 3;

/** A cell's id: its row's and its period. */
function cellKey(cohort: Cohort | null, period: number): string {
  return `${cohort?.id ?? "average"}:${period}`;
}

/** The row and period a cell's id names; the row is `"average"` for the average row. */
function cellOf(id: string) {
  const split = id.lastIndexOf(":");
  return { owner: id.slice(0, split), period: Number(id.slice(split + 1)) };
}

/**
 * Cohorts by when they started (rows, oldest first) and how they held up in each period since
 * (columns): retention or any count per cohort, each cell shaded by its value, with the periods
 * still to come left as a hatched triangle, each cohort's size at the left, and an average row
 * over them, weighted by size. The menu switches between percentages and counts, and between
 * shading each row and shading the whole table.
 */
export function CohortTable({
  cohorts,
  noun = "user",
  period = "week",
  initialShow = "percent",
  initialShading = "table",
  actions,
  selected: selectedProp,
  initialSelected,
  onSelect,
  maxHeight = 560,
  ...named
}: CohortTableProps): ReactElement {
  const { card, label } = resolveChartCard(named, COHORT_MARK);
  // Each cohort's size bar takes the card's color.
  const color = card?.color ?? COHORT_MARK.color;
  const clock = useTimeClock();
  const numbers = numberFormats(clock.region);
  const nouns = `${noun}s`;
  const [box, width] = useElementWidth<HTMLDivElement>();
  const [show, setShow] = useState<CohortShow>(initialShow);
  const [shading, setShading] = useState<CohortShading>(initialShading);
  const [hovered, setHovered] = useState<CohortCell | null>(null);
  // Which cell is picked, by its id rather than its numbers, so switching to counts reads it again.
  const [ownSelected, setOwnSelected] = useState<string | null>(initialSelected ?? null);
  const pickedId = selectedProp !== undefined ? selectedProp : ownSelected;
  const setSelected = (cell: CohortCell | null) => {
    setOwnSelected(cell?.id ?? null);
    onSelect?.(cell);
  };

  const periods = cohortPeriods(cohorts);
  const averages = useMemo(() => cohortAverages(cohorts, periods, show), [cohorts, periods, show]);
  const counts = useMemo(() => cohortAverages(cohorts, periods, "count"), [cohorts, periods]);
  const values = useMemo(
    () =>
      cohorts.map((cohort) =>
        Array.from({ length: periods }, (_, at) => cohortValue(cohort, at, show)),
      ),
    [cohorts, periods, show],
  );
  // The average row shades on its own scale with the cohorts, so it reads like any other row.
  const shades = useMemo(
    () => cohortShades([averages, ...values], shading),
    [averages, values, shading],
  );
  const cellAt = useCallback(
    (cohort: Cohort | null, at: number): CohortCell | null => {
      const value = (cohort ? values[cohorts.indexOf(cohort)] : averages)?.[at] ?? null;
      if (value === null) {
        return null;
      }
      const count = cohort ? (cohort.values[at] ?? 0) : (counts[at] ?? 0);
      return { id: cellKey(cohort, at), cohort, period: at, value, count, of: cohort?.size ?? 0 };
    },
    [cohorts, values, averages, counts],
  );
  const selected = useMemo(() => {
    if (pickedId === null) {
      return null;
    }
    const { owner, period: at } = cellOf(pickedId);
    const cohort = owner === "average" ? null : cohorts.find((each) => each.id === owner);
    return cohort === undefined ? null : cellAt(cohort, at);
  }, [pickedId, cohorts, cellAt]);
  const totalSize = cohorts.reduce((sum, cohort) => sum + cohort.size, 0);
  const largestSize = Math.max(1, valueExtent(cohorts, (cohort) => cohort.size)[1]);

  const rows = useMemo(
    (): ReadonlyArray<CohortRow> => [
      { kind: "header" },
      { kind: "average" },
      ...cohorts.map((_, index): CohortRow => ({ kind: "cohort", index })),
    ],
    [cohorts],
  );

  const phone = width > 0 && width < PHONE;
  const names = phone ? PHONE_NAMES : NAMES;
  const cell =
    width > 0
      ? Math.max(MIN_CELL, Math.min(MAX_CELL, (width - names) / Math.max(1, periods)))
      : MAX_CELL;
  const plotWidth = width > 0 ? cell * periods : undefined;

  const valueText = (value: number) =>
    show === "percent"
      ? `${numbers.number(value * 100, { max: value < 0.1 ? 1 : 0 })}%`
      : formatCount(value, clock.region);
  const fullText = (value: number) =>
    show === "percent"
      ? `${numbers.number(value * 100, { max: 1 })}%`
      : numbers.number(value, { max: 1 });
  const periodName = (at: number) => `${period.charAt(0).toUpperCase()}${period.slice(1)} ${at}`;
  const cohortName = (cohort: Cohort | null) =>
    cohort
      ? `${period.charAt(0).toUpperCase()}${period.slice(1)} of ${dateText(cohort.start, clock)}`
      : "Average";

  const layout: ChartRowsLayout<CohortRow, CohortCell> = useCallback(
    (laidOut, first, frame) => {
      const labeled = frame.width / Math.max(1, periods) >= LABELED_CELL;
      const marks: Array<ChartMark<CohortCell>> = [];
      laidOut.forEach((row, offset) => {
        if (row.kind === "header") {
          return;
        }
        const top = (first + offset) * frame.rowHeight;
        const cohort = row.kind === "cohort" ? (cohorts[row.index] ?? null) : null;
        const lineShades = shades[row.kind === "cohort" ? row.index + 1 : 0] ?? [];
        for (let at = 0; at < periods; at += 1) {
          const datum = cellAt(cohort, at);
          const base = { kind: "rect", x: at, y: top, w: 1, h: frame.rowHeight, inset: 1 } as const;
          if (datum === null) {
            // A period still to come.
            marks.push({
              ...base,
              radius: RADIUS,
              fill: "empty",
              hatch: true,
              opacity: 0.5,
              fades: false,
            });
            continue;
          }
          const amount = lineShades[at] ?? 0;
          marks.push({
            ...base,
            id: datum.id,
            datum,
            radius: RADIUS,
            fill: { heat: Math.max(0.04, amount) },
            fades: false,
          });
          if (labeled) {
            marks.push({
              kind: "text",
              x: at + 0.5,
              y: top + frame.rowHeight / 2,
              text: valueText(datum.value),
              align: "center",
              fill: inkOn({ heat: amount }),
              weight: row.kind === "average" ? 600 : 400,
              layer: "front",
            });
          }
        }
      });
      return marks;
    },
    // `valueText` reads `show` and the region alone.
    [cohorts, cellAt, shades, periods, show, clock.region],
  );

  const describe = (datum: CohortCell) => {
    const share =
      datum.cohort && show === "percent"
        ? `${numbers.number(datum.count)} of ${numbers.number(datum.of)}, ${fullText(datum.value)}`
        : fullText(datum.value);
    return `${cohortName(datum.cohort)}, ${periodName(datum.period).toLowerCase()}: ${share}`;
  };

  const tooltip = (datum: CohortCell) => {
    const average = averages[datum.period];
    return {
      label: `${cohortName(datum.cohort)}, ${periodName(datum.period).toLowerCase()}`,
      items: [
        {
          id: "value",
          label: show === "percent" ? "Share" : "Count",
          value: fullText(datum.value),
          color: paintCss({ heat: Math.max(0.04, shadeOf(datum)) }),
        },
        ...(datum.cohort
          ? [
              {
                id: "count",
                label: show === "percent" ? capitalized(nouns) : "Of",
                value:
                  show === "percent"
                    ? `${numbers.number(datum.count)} of ${numbers.number(datum.of)}`
                    : `${numbers.number(datum.of)} at the start`,
              },
              ...(average !== null && average !== undefined
                ? [{ id: "average", label: "Average", value: fullText(average) }]
                : []),
            ]
          : [
              {
                id: "cohorts",
                label: "Over",
                value: numbers.count(reached(datum.period), "cohort"),
              },
            ]),
      ],
    };
  };
  const reached = (at: number) =>
    cohorts.filter((cohort) => cohort.values[at] !== undefined).length;
  const shadeOf = (datum: CohortCell) =>
    shades[datum.cohort ? cohorts.indexOf(datum.cohort) + 1 : 0]?.[datum.period] ?? 0;

  const rowText = (cohort: Cohort | null) => {
    const line = cohort ? (values[cohorts.indexOf(cohort)] ?? []) : averages;
    return [
      cohortName(cohort),
      ...line.map((value) => (value === null ? "" : fullText(value))),
    ].join("\t");
  };
  const cellActions = (datum: CohortCell): ReadonlyArray<Action> => [
    ...(actions?.(datum) ?? []),
    copyAction("value", describe(datum)),
    copyAction("row", rowText(datum.cohort)),
  ];
  const chartActions = (): ReadonlyArray<Action> => [
    {
      group: "other",
      label: show === "percent" ? "Show counts" : "Show percentages",
      icon: show === "percent" ? HashIcon : PercentIcon,
      onSelect: () => setShow(show === "percent" ? "count" : "percent"),
    },
    {
      group: "other",
      label: shading === "table" ? "Shade each row" : "Shade across the table",
      icon: shading === "table" ? RowsIcon : GridFourIcon,
      onSelect: () => setShading(shading === "table" ? "row" : "table"),
    },
  ];

  const first = cohorts[0];
  const last = cohorts.at(-1);
  const later = averages.findLastIndex((value, at) => at > 0 && value !== null);
  const summary =
    first && last
      ? `${numbers.count(cohorts.length, "cohort")} of ${numbers.count(totalSize, noun, nouns)}, from ${dateText(first.start, clock)} to ${dateText(last.start, clock)}.${
          averages[1] !== null && averages[1] !== undefined && later > 0
            ? ` On average ${fullText(averages[1])} in ${period} 1 and ${fullText(averages[later] ?? 0)} in ${period} ${later}.`
            : ""
        }`
      : `No cohorts.`;

  const lit = (row: CohortRow) => {
    const of =
      row.kind === "cohort" ? cohorts[row.index] : row.kind === "average" ? null : undefined;
    return of !== undefined && (hovered?.cohort === of || selected?.cohort === of);
  };

  const name = (row: CohortRow): ReactNode => {
    if (row.kind === "header") {
      return (
        <Group
          justify="space-between"
          wrap="nowrap"
          h="100%"
          px={6}
          style={{ width: "100%", marginInlineEnd: 8, userSelect: "none" }}
        >
          <Text fz="var(--graffiti-chart-font-size)" c="var(--graffiti-chart-axis)">
            Cohort
          </Text>
          <Text fz="var(--graffiti-chart-font-size)" c="var(--graffiti-chart-axis)">
            {capitalized(nouns)}
          </Text>
        </Group>
      );
    }
    const cohort = row.kind === "cohort" ? cohorts[row.index] : undefined;
    const size = cohort?.size ?? totalSize;
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          width: "100%",
          height: "100%",
          paddingInline: 6,
          marginInlineEnd: 8,
          borderRadius: "var(--graffiti-chart-radius)",
          cornerShape: "squircle",
          background: lit(row) ? paintCss("hover") : undefined,
        }}
      >
        <Text
          truncate
          fw={row.kind === "average" ? 600 : 400}
          style={{ flex: 1, minWidth: 0, fontSize: "calc(var(--graffiti-chart-font-size) + 1px)" }}
        >
          {cohort ? dateText(cohort.start, clock) : "Average"}
        </Text>
        {cohort && !phone ? (
          // The cohort's size against the largest, so a small cohort's shares read with care.
          <Box
            aria-hidden
            w={28}
            h={4}
            style={{
              flex: "none",
              background: paintCss("empty"),
              borderRadius: "var(--mantine-radius-xl)",
              cornerShape: "round",
            }}
          >
            <Box
              h={4}
              w={`${(size / largestSize) * 100}%`}
              style={{
                background: paintCss({ color, part: "solid" }),
                borderRadius: "var(--mantine-radius-xl)",
                cornerShape: "round",
              }}
            />
          </Box>
        ) : null}
        <Text
          fw={row.kind === "average" ? 600 : 400}
          ta="end"
          style={{
            flex: "none",
            minWidth: phone ? 30 : 40,
            fontSize: "var(--graffiti-chart-font-size)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {numbers.compact(size)}
        </Text>
      </div>
    );
  };

  const selectedText = selected ? describe(selected) : null;
  const selectedAverage = selected ? averages[selected.period] : null;

  return (
    <ChartCardOrBare card={card} actions={chartActions}>
      <ChartLegend
        align="start"
        ramp={{
          scale: "heat",
          from: show === "percent" ? "Fewer remain" : "Less",
          to: `${show === "percent" ? "More remain" : "More"}, ${shading === "row" ? "within each row" : "across the table"}`,
        }}
      />
      <div ref={box}>
        <ChartRows<CohortRow, CohortCell>
          label={label}
          summary={summary}
          rows={rows}
          rowKey={(row) => (row.kind === "cohort" ? (cohorts[row.index]?.id ?? "") : row.kind)}
          rowHeight={ROW}
          maxHeight={maxHeight}
          width={plotWidth}
          x={{ domain: [0, Math.max(1, periods)], zoom: true, maxZoom: Math.max(1, periods / 4) }}
          layout={layout}
          name={name}
          nameWidth={names}
          stackNames={false}
          rowOf={(id) => {
            const { owner } = cellOf(id);
            if (owner === "average") {
              return 1;
            }
            const index = cohorts.findIndex((cohort) => cohort.id === owner);
            return index === -1 ? -1 : index + 2;
          }}
          selected={selected?.id ?? null}
          selectionFades={false}
          onSelect={setSelected}
          onHover={setHovered}
          onActivate={setSelected}
          describe={describe}
          tooltip={tooltip}
          actions={cellActions}
          chartActions={chartActions}
        >
          {(transform) => (
            <Box style={{ pointerEvents: "none" }}>
              {Array.from({ length: periods }, (_, at) => {
                const left = transform.x(at);
                const w = transform.x(at + 1) - left;
                const lit = hovered?.period === at || (!hovered && selected?.period === at);
                return w < 14 ? null : (
                  <Text
                    key={at}
                    ta="center"
                    style={{
                      position: "absolute",
                      left,
                      width: w,
                      top: transform.y(0),
                      height: ROW,
                      lineHeight: `${ROW}px`,
                      fontSize: "var(--graffiti-chart-font-size)",
                      color: lit ? "var(--graffiti-chart-text)" : "var(--graffiti-chart-axis)",
                      fontWeight: lit ? 600 : 400,
                      userSelect: "none",
                    }}
                  >
                    {at}
                  </Text>
                );
              })}
            </Box>
          )}
        </ChartRows>
      </div>
      {selected && selectedText ? (
        <Text fz="sm">
          {selectedText}
          {selected.cohort && selectedAverage !== null && selectedAverage !== undefined ? (
            <Text span c="dimmed" inherit>
              {" "}
              against an average of {fullText(selectedAverage)}
            </Text>
          ) : null}
        </Text>
      ) : null}
    </ChartCardOrBare>
  );
}

function capitalized(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
}
