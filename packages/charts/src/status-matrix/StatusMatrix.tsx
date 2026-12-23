import { numberFormats } from "@graffiti/shared/format/format.js";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Text } from "@mantine/core";
import { PulseIcon, SortAscendingIcon, SquaresFourIcon, TableIcon } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { colorByAction, copyAction } from "../core/actions.ts";
import type { ChartCategorySpec } from "../core/axes.ts";
import { useElementWidth } from "../core/canvas.ts";
import { categoryBand } from "../core/category.ts";
import { ChartCategoryNames } from "../core/ChartCategoryNames.tsx";
import { ChartCategoryPill } from "../core/ChartCategoryPill.tsx";
import { ChartRows } from "../core/ChartRows.tsx";
import type { ChartRowsLayout } from "../core/ChartRows.tsx";
import { useChartState } from "../core/chartState.ts";
import { ChartLinkSource, useChartLink } from "../core/link.tsx";
import type { LinkedThing } from "../core/link.tsx";
import { markIdParts } from "../core/markId.ts";
import { paintCss } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import { rowOrder, rowTrouble, stateCounts, statusCellId } from "./matrix.ts";
import type {
  StatusCell,
  StatusColumn,
  StatusFact,
  StatusMeasure,
  StatusRow,
  MatrixCellState,
} from "./matrix.ts";
import { statusColumnLayout } from "./statusColumns.ts";

export type {
  StatusCell,
  StatusColumn,
  StatusFact,
  StatusMeasure,
  StatusRow,
  MatrixCellState,
} from "./matrix.ts";

/**
 * A cell with its row and column: what `onSelect` hands back. Its `id` is
 * `statusCellId(row.id, column.id)`.
 */
export interface StatusMatrixHit<C extends StatusCell = StatusCell> {
  readonly id: string;
  readonly row: StatusRow;
  readonly column: StatusColumn;
  readonly cell: C;
}

/** A cell someone points at, and where it's drawn: the row's place and the column's index. */
interface MatrixHit<C extends StatusCell> extends StatusMatrixHit<C> {
  readonly r: number;
  readonly c: number;
}

/** One of the matrix's rows: its index among `rows`, and its place as drawn. */
interface MatrixRow {
  readonly index: number;
  readonly r: number;
}

const DENSE_ROW = 16;
const ROOMY_ROW = 24;
const NAMES = 150;
const PHONE_NAMES = 104;
const PHONE = 560;
/** The widest a cell grows, so a small grid doesn't stretch across the page. */
const DENSE_CELL = 24;
const ROOMY_CELL = 140;
const RADIUS = 3;
/** Pixels between groups of columns. */
const GROUP_GAP = 4;
/** The narrowest a cell gets before the grid's width stops following the page; zoom reaches the rest. */
const MIN_CELL = 0.25;

/** A cell's mark id: its row's and its column's, whatever their ids hold. */
function keyOf(row: StatusRow, column: StatusColumn): string {
  return statusCellId(row.id, column.id);
}

/**
 * A grid, named by a `card` (a table mark, green, unless the card names another) or by a `label`
 * alone, drawn bare.
 */
export type StatusMatrixProps<C extends StatusCell> = StatusMatrixOwnProps<C> & ChartCardOrLabel;

interface StatusMatrixOwnProps<C extends StatusCell> {
  rows: ReadonlyArray<StatusRow>;
  columns: ReadonlyArray<StatusColumn>;
  /** By row, then column; null for a pair with nothing to show. */
  cells: ReadonlyArray<ReadonlyArray<C | null>>;
  states: Readonly<Record<string, MatrixCellState>>;
  /** What a row and a column are, in words: "service", "location". */
  rowNoun: string;
  columnNoun: string;
  /** Rows as tall as a list's, with each column's name over it, for a small grid. */
  roomy?: boolean | undefined;
  /** More ways to color cells, beside State. */
  measures?: ReadonlyArray<StatusMeasure<C>> | undefined;
  /** Lines for a cell's tooltip, under its state: its error rate, its latency. */
  facts?: ((cell: C) => ReadonlyArray<StatusFact>) | undefined;
  /** A selected cell's detail, under the grid. */
  detail?: ((row: StatusRow, column: StatusColumn, cell: C) => ReactNode) | undefined;
  /** A cell's own actions for its menu: ways to open it elsewhere, silencing it. */
  actions?: ((row: StatusRow, column: StatusColumn, cell: C) => ReadonlyArray<Action>) | undefined;
  /** The selected cell's id (`statusCellId`), when the page keeps it; the grid keeps its own otherwise. */
  selected?: string | null | undefined;
  /** The cell selected to start with, by its `statusCellId`. */
  initialSelected?: string | null | undefined;
  onSelect?: ((hit: StatusMatrixHit<C> | null) => void) | undefined;
  /** The tallest the grid grows, its column headings included; past it the rows scroll. */
  maxHeight?: number | undefined;
}

/** Nothing, as one value, so a default keeps what depends on it from rerunning. */
const NO_MEASURES: ReadonlyArray<never> = [];

/**
 * Anything by anything as one grid of cells, colored by state or by a measure: every service in
 * every location, hosts by project. Rows sort worst first, a crosshair follows the pointer, and a
 * selected cell shows its detail. Names are DOM text; the cells, thousands of them, are marks on
 * one canvas.
 */
export function StatusMatrix<C extends StatusCell>({
  rows,
  columns,
  cells,
  states,
  rowNoun,
  columnNoun,
  roomy = false,
  measures = NO_MEASURES,
  facts,
  detail,
  actions,
  selected: pageSelected,
  initialSelected = null,
  onSelect,
  maxHeight = 720,
  ...props
}: StatusMatrixProps<C>): ReactElement {
  const named = resolveChartCard(props, { icon: TableIcon, color: "green" });
  const clock = useTimeClock();
  const numbers = numberFormats(clock.region);
  const link = useChartLink();
  const [box, width] = useElementWidth<HTMLDivElement>();
  const [colorBy, setColorBy] = useState("state");
  const [byName, setByName] = useState(false);
  const [hovered, setHovered] = useState<MatrixHit<C> | null>(null);
  // Which cell is picked, by its id, so its detail reads the cells as they are now.
  const [ownPicked, setPicked] = useChartState<string | null>(initialSelected, [rows, columns]);
  const picked = pageSelected === undefined ? ownPicked : pageSelected;

  const rowHeight = roomy ? ROOMY_ROW : DENSE_ROW;
  // The header's lines: the groups and the hovered column's name, or each column's name when roomy.
  const headerLines = roomy ? 1 : 2;
  const names = width > 0 && width < PHONE ? PHONE_NAMES : NAMES;
  // Cells share the width, up to a cap so a small grid doesn't stretch, with a few pixels
  // between groups. A new width lays the columns out again; zoom never does.
  const groupCount = useMemo(() => new Set(columns.map((column) => column.group)).size, [columns]);
  const cap = roomy ? ROOMY_CELL : DENSE_CELL;
  const room = width - names - GROUP_GAP * (groupCount - 1);
  const cell = width > 0 ? categoryBand(room, columns.length, MIN_CELL, cap) : cap;
  const placed = useMemo(() => statusColumnLayout(columns, GROUP_GAP / cell), [columns, cell]);
  // Each column's name when roomy, or each group's over its columns.
  const headerNames = useMemo(
    (): ChartCategorySpec => ({
      type: "category",
      categories: roomy
        ? columns.map((column, c) => {
            const from = placed.x[c] ?? 0;
            return { id: column.id, label: column.label, from, to: from + 1 };
          })
        : placed.groups.map((group) => ({ id: group.label, ...group })),
      side: "top",
      align: "start",
    }),
    [roomy, columns, placed],
  );
  const order = useMemo(() => rowOrder(rows, cells, states, byName), [rows, cells, states, byName]);
  const shownRows = useMemo(() => order.map((index, r): MatrixRow => ({ index, r })), [order]);
  const drawnAt = useMemo(
    () => new Map(order.map((index, r) => [rows[index]?.id, r])),
    [order, rows],
  );
  const plotWidth = width > 0 ? placed.span * cell : undefined;

  const measure = measures.find((each) => each.value === colorBy);
  const layout: ChartRowsLayout<MatrixRow, MatrixHit<C>> = useCallback(
    (laidOut, first, frame) => {
      const marks: Array<ChartMark<MatrixHit<C>>> = [];
      laidOut.forEach((line, offset) => {
        const row = rows[line.index];
        if (!row) {
          return;
        }
        const top = (first + offset) * frame.rowHeight;
        (cells[line.index] ?? []).forEach((cell, c) => {
          const column = columns[c];
          const look = cell ? states[cell.state] : undefined;
          if (!cell || !column || !look) {
            return;
          }
          marks.push({
            kind: "rect",
            id: keyOf(row, column),
            datum: { id: keyOf(row, column), row, column, cell, r: line.r, c },
            x: placed.x[c] ?? 0,
            y: top,
            w: 1,
            h: frame.rowHeight,
            inset: 0.5,
            radius: RADIUS,
            minWidth: 1,
            fill: measure?.paint(cell) ?? look.paint,
            // Healthy cells stay quiet, a little stronger as their amount rises, so trouble stands out.
            opacity: !measure && look.quiet ? 0.26 + 0.3 * Math.min(1, cell.amount ?? 0) : 1,
            hatch: cell.hatched,
            // The crosshair dims the grid instead, so a selected cell keeps its row and column readable.
            fades: false,
          });
        });
      });
      return marks;
    },
    [rows, cells, columns, states, placed, measure],
  );

  const hitAt = (r: number, c: number): MatrixHit<C> | null => {
    const index = order[r];
    const row = index === undefined ? undefined : rows[index];
    const column = columns[c];
    const cell = index === undefined ? undefined : cells[index]?.[c];
    return row && column && cell ? { id: keyOf(row, column), row, column, cell, r, c } : null;
  };

  // Another chart pointing at a row (its service, or something naming it) washes its name.
  const other = [link.selected, link.hovered].find((thing) => thing && !link.fromHere(thing));
  const otherRows = new Set(other ? [other.id, other.service, ...(other.refs ?? [])] : []);

  const [pickedRow, pickedColumn] = picked ? markIdParts(picked) : [];
  const selected =
    pickedRow === undefined
      ? null
      : hitAt(
          drawnAt.get(String(pickedRow)) ?? -1,
          columns.findIndex((column) => column.id === String(pickedColumn)),
        );
  const select = (hit: MatrixHit<C> | null) => {
    setPicked(hit?.id ?? null);
    onSelect?.(hit ? { id: hit.id, row: hit.row, column: hit.column, cell: hit.cell } : null);
  };
  const cellActions = (hit: MatrixHit<C>): ReadonlyArray<Action> => [
    ...(detail
      ? [
          {
            group: "primary" as const,
            label: "Open its detail",
            icon: SquaresFourIcon,
            onSelect: () => select(hit),
          },
        ]
      : []),
    ...(actions?.(hit.row, hit.column, hit.cell) ?? []),
    copyAction(columnNoun, hit.column.label),
  ];
  const chartActions = (): ReadonlyArray<Action> => [
    {
      group: "other",
      label: byName ? "Sort by worst" : "Sort by name",
      icon: SortAscendingIcon,
      onSelect: () => setByName(!byName),
    },
    ...(measures.length > 0
      ? [
          colorByAction(
            colorBy,
            [
              { value: "state", label: "State", icon: PulseIcon },
              ...measures.map(({ value, label, icon: measureIcon }) => ({
                value,
                label,
                icon: measureIcon,
              })),
            ],
            setColorBy,
          ),
        ]
      : []),
  ];

  const counts = stateCounts(cells, states);
  const worst = order[0];
  const worstRow = worst === undefined ? undefined : rows[worst];
  const worstTrouble = worst === undefined ? null : rowTrouble(cells[worst] ?? [], states);
  const summary = `${numbers.count(rows.length, rowNoun)} by ${numbers.count(columns.length, columnNoun)}: ${counts
    .map(
      ({ state, count }) =>
        `${numbers.number(count)} ${(states[state]?.label ?? state).toLowerCase()}`,
    )
    .join(
      ", ",
    )}.${worstRow && worstTrouble && worstTrouble.count > 0 ? ` ${worstRow.label} needs the most attention, in ${numbers.count(worstTrouble.count, columnNoun)}.` : ""}`;

  const name = (line: MatrixRow): ReactNode => {
    const row = rows[line.index];
    if (!row) {
      return null;
    }
    const trouble = rowTrouble(cells[line.index] ?? [], states);
    const lit = hovered?.r === line.r || selected?.row.id === row.id || otherRows.has(row.id);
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
          background: lit ? paintCss(hovered?.r === line.r ? "hover" : "selection") : undefined,
        }}
      >
        <Text
          ff="monospace"
          truncate
          style={{ flex: 1, minWidth: 0, fontSize: "calc(var(--graffiti-chart-font-size) + 1px)" }}
        >
          {row.label}
        </Text>
        {trouble.count > 0 ? (
          <Text
            fw={600}
            style={{
              flex: "none",
              fontSize: "var(--graffiti-chart-font-size)",
              color: paintCss(trouble.worst >= 3 ? "error" : "slow"),
            }}
          >
            {numbers.number(trouble.count)}
          </Text>
        ) : null}
      </div>
    );
  };

  return (
    <ChartLinkSource source={link.source}>
      <ChartCardOrBare card={named.card} actions={chartActions}>
        <ChartLegend
          align="start"
          items={counts.map(({ state, count }) => ({
            id: state,
            label: states[state]?.label ?? state,
            color: paintCss(states[state]?.paint ?? "empty"),
            value: numbers.compact(count),
          }))}
        />
        <div ref={box}>
          <ChartRows<MatrixRow, MatrixHit<C>>
            label={named.label}
            summary={summary}
            rows={shownRows}
            rowKey={(line) => rows[line.index]?.id ?? ""}
            rowHeight={rowHeight}
            maxHeight={maxHeight}
            // The groups and the hovered column's name, or each column's name when roomy, kept
            // over the columns as they zoom.
            header={(transform) => (
              <Box style={{ position: "relative", height: headerLines * rowHeight }}>
                <ChartCategoryNames
                  axis="x"
                  spec={headerNames}
                  transform={transform}
                  size={rowHeight}
                />
                {!roomy && hovered ? (
                  <ChartCategoryPill
                    center={transform.x((placed.x[hovered.c] ?? 0) + 0.5)}
                    top={rowHeight}
                    width={transform.width}
                    edge={30}
                  >
                    {hovered.column.label}
                  </ChartCategoryPill>
                ) : null}
              </Box>
            )}
            width={plotWidth}
            x={{ domain: [0, placed.span], zoom: true, maxZoom: Math.max(1, placed.span / 4) }}
            layout={layout}
            name={name}
            nameWidth={names}
            // The cells' widths come from what the names leave, so names keep a column of their own.
            stackNames={false}
            rowOf={(id) => {
              const r = drawnAt.get(String(markIdParts(id)[0]));
              return r ?? -1;
            }}
            selected={selected ? keyOf(selected.row, selected.column) : null}
            onSelect={select}
            onHover={setHovered}
            onActivate={select}
            navigate={(hit, direction) => {
              // The row's place now, since a selection outlives a change of sort.
              const r = drawnAt.get(hit.row.id) ?? hit.r;
              const next =
                direction === "up"
                  ? hitAt(r - 1, hit.c)
                  : direction === "down"
                    ? hitAt(r + 1, hit.c)
                    : hitAt(r, hit.c + (direction === "right" ? 1 : -1));
              return next ? keyOf(next.row, next.column) : null;
            }}
            describe={(hit) =>
              `${hit.row.label} in ${hit.column.label}, ${states[hit.cell.state]?.label ?? hit.cell.state}`
            }
            tooltip={(hit) => ({
              label: `${hit.row.label} in ${hit.column.label}`,
              items: [
                {
                  id: "state",
                  label: states[hit.cell.state]?.label ?? hit.cell.state,
                  color: paintCss(states[hit.cell.state]?.paint ?? "empty"),
                },
                ...(facts?.(hit.cell) ?? []).map((fact) => ({ id: fact.label, ...fact })),
              ],
            })}
            actions={cellActions}
            chartActions={chartActions}
            link={(hit): LinkedThing => ({
              kind: "cell",
              id: keyOf(hit.row, hit.column),
              label: `${hit.row.label} in ${hit.column.label}`,
              service: hit.row.id,
              refs: [hit.row.id, hit.column.id],
            })}
            overlay={(ctx, transform, theme) => {
              if (!hovered) {
                return;
              }
              // The crosshair: everything outside the hovered cell's row and column fades back.
              const top = transform.y(0);
              const bottom = transform.y(rows.length * rowHeight);
              const rowTop = transform.y(hovered.r * rowHeight);
              const rowBottom = rowTop + rowHeight;
              const left = transform.x(placed.x[hovered.c] ?? 0);
              const right = transform.x((placed.x[hovered.c] ?? 0) + 1);
              ctx.fillStyle = theme.paint("panel");
              ctx.globalAlpha = 0.55;
              for (const [y0, y1] of [
                [top, rowTop],
                [rowBottom, bottom],
              ] as const) {
                ctx.fillRect(0, y0, left, y1 - y0);
                ctx.fillRect(right, y0, transform.width - right, y1 - y0);
              }
              ctx.globalAlpha = 1;
            }}
          />
        </div>
        {selected && detail ? detail(selected.row, selected.column, selected.cell) : null}
      </ChartCardOrBare>
    </ChartLinkSource>
  );
}
