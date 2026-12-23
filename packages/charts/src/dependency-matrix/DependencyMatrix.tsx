import { numberFormats } from "@graffiti/shared/format/format.js";
import { scrollToShow } from "@graffiti/shared/long-list/index.ts";
import type { Action } from "@graffiti/ui/actions";
import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Group, Stack, Text } from "@mantine/core";
import {
  ArrowUpIcon,
  ArrowsClockwiseIcon,
  ArrowsInLineVerticalIcon,
  ArrowsLeftRightIcon,
  ArrowsOutLineVerticalIcon,
  CaretDownIcon,
  CaretRightIcon,
  FolderSimpleIcon,
  GraphIcon,
  HashIcon,
  SortAscendingIcon,
  StackIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { ChartButton } from "../ChartButton.tsx";
import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { copyAction } from "../core/actions.ts";
import type { ChartCategorySpec } from "../core/axes.ts";
import { useElementWidth } from "../core/canvas.ts";
import { categoryBand } from "../core/category.ts";
import { ChartCategoryNames } from "../core/ChartCategoryNames.tsx";
import { ChartCategoryPill } from "../core/ChartCategoryPill.tsx";
import { ChartRows } from "../core/ChartRows.tsx";
import type { ChartRowsLayout } from "../core/ChartRows.tsx";
import type { LinkedThing } from "../core/link.tsx";
import { paintCss } from "../core/paint.ts";
import type { ChartPaint } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import type { ChartInterval } from "../scale.ts";
import { dependencyCycles, dsmCellKey, dsmColumnView, dsmShade, layoutDsm } from "./dsm.ts";
import type { DsmCell, DsmDependency, DsmItem, DsmModule, DsmOrder } from "./dsm.ts";

export type { DsmCell, DsmDependency, DsmItem, DsmModule, DsmOrder } from "./dsm.ts";

/**
 * What a menu or a selection is about: a module, from its name's menu, or a cell, where its row's
 * item depends on its column's. A module's `id` is its own; a cell's is `dsmCellKey(row, column)`
 * from `@graffiti/charts/dependency-matrix/dsm.ts`, the row's id and the column's joined by →.
 */
export type DependencyMatrixDatum =
  | { readonly kind: "module"; readonly id: string; readonly module: DsmItem }
  | {
      readonly kind: "cell";
      readonly id: string;
      readonly cell: DsmCell;
      readonly row: DsmItem;
      readonly column: DsmItem;
    };

/** A cell as `DependencyMatrix` hands it back: what its selection is. */
type DependencyMatrixCellDatum = Extract<DependencyMatrixDatum, { kind: "cell" }>;

/** A cell someone points at, with the items in its row and its column. */
interface DsmHit {
  readonly cell: DsmCell;
  readonly row: DsmItem;
  readonly column: DsmItem;
}

/** A row of the chart: a line of the header over the grid, or one of the matrix's slots. */
type DsmRow =
  | { readonly kind: "header"; readonly line: number }
  | { readonly kind: "slot"; readonly slot: number };

const HEADER_LINES = 2;
/** The largest a cell gets, and the shortest a row, so names stay readable. */
const MAX_CELL = 20;
const MIN_ROW = 14;
/**
 * The narrowest a cell gets, so it can be read and tapped: square with the rows, and as wide as a
 * dense `StatusMatrix` row is tall. Past it, as on a phone, the grid shows the columns that fit and
 * a drag or swipe pans through the rest, with the names kept beside it; a desktop page's grid fits.
 */
const MIN_CELL = 16;
const NAMES = 200;
const PHONE_NAMES = 128;
const PHONE = 560;
const RADIUS = 2;

/**
 * A matrix, named by a `card` (a graph mark, violet, unless the card names another) or by a
 * `label` alone, drawn bare.
 */
export type DependencyMatrixProps = DependencyMatrixOwnProps & ChartCardOrLabel;

interface DependencyMatrixOwnProps {
  /** The modules, each in the folder that groups it. */
  modules: ReadonlyArray<DsmModule>;
  /** Which module depends on which, and how many times. */
  dependencies: ReadonlyArray<DsmDependency>;
  /** What a dependency counts, plural: "imports" by default. */
  unit?: string | undefined;
  /** How rows and columns start out ordered; by name by default. */
  initialOrder?: DsmOrder | undefined;
  /** Folders that start out collapsed to one row and column each. */
  initialCollapsed?: ReadonlyArray<string> | undefined;
  /** The selected cell's id, when the page keeps it; the matrix keeps its own otherwise. */
  selected?: string | null | undefined;
  /** The cell selected to start with, by its id. */
  initialSelected?: string | null | undefined;
  onSelect?: ((cell: DependencyMatrixCellDatum | null) => void) | undefined;
  /** A module's or a cell's own actions for its menu, like opening a module on the code host. */
  actions?: ((datum: DependencyMatrixDatum) => ReadonlyArray<Action>) | undefined;
  /** The tallest the matrix grows, its column headings included; past it the rows scroll. */
  maxHeight?: number | undefined;
}

/** Nothing, as one value, so a default keeps what depends on it from rerunning. */
const NONE_COLLAPSED: ReadonlyArray<string> = [];

/**
 * A dependency structure matrix: modules as rows and as columns in the same order, with a cell
 * where a row's module depends on a column's, darker the more it does. Modules sit under their
 * folders, which collapse to one row and column; dependencies in a cycle are red; and ordered by
 * layers from the menu, anything above the diagonal points upward, outlined in amber.
 */
export function DependencyMatrix({
  modules,
  dependencies,
  unit = "imports",
  initialOrder = "name",
  initialCollapsed = NONE_COLLAPSED,
  selected: pageSelected,
  initialSelected = null,
  onSelect,
  actions,
  maxHeight = 640,
  ...props
}: DependencyMatrixProps): ReactElement {
  const named = resolveChartCard(props, { icon: GraphIcon, color: "violet" });
  const clock = useTimeClock();
  const numbers = numberFormats(clock.region);
  const [box, width] = useElementWidth<HTMLDivElement>();
  const [order, setOrder] = useState<DsmOrder>(initialOrder);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set(initialCollapsed));
  const [showCounts, setShowCounts] = useState(false);
  const [hovered, setHovered] = useState<DsmHit | null>(null);
  const [ownSelected, setOwnSelected] = useState<string | null>(initialSelected);
  const selectedKey = pageSelected === undefined ? ownSelected : pageSelected;
  const [panned, setPanned] = useState<ChartInterval | null>(null);

  const matrix = useMemo(
    () => layoutDsm(modules, dependencies, order, collapsed),
    [modules, dependencies, order, collapsed],
  );
  const cycles = useMemo(
    () =>
      dependencyCycles(
        modules.map((module) => module.id),
        dependencies,
      ),
    [modules, dependencies],
  );
  const inCycle = useMemo(() => new Set(cycles.flat()), [cycles]);
  const labelOf = useMemo(
    () => new Map(modules.map((module) => [module.id, module.label])),
    [modules],
  );
  const { slots, items, cells, max } = matrix;
  const byKey = useMemo(() => {
    const map = new Map<string, DsmHit>();
    for (const cell of cells) {
      const row = items[cell.row];
      const column = items[cell.column];
      if (row && column) {
        map.set(dsmCellKey(row, column), { cell, row, column });
      }
    }
    return map;
  }, [cells, items]);
  const byRow = useMemo(() => {
    const map = new Map<number, Array<DsmHit>>();
    for (const hit of byKey.values()) {
      const list = map.get(hit.cell.row) ?? [];
      list.push(hit);
      map.set(hit.cell.row, list);
    }
    return map;
  }, [byKey]);
  const selected = selectedKey ? (byKey.get(selectedKey) ?? null) : null;
  const reverseOf = (hit: DsmHit) => byKey.get(dsmCellKey(hit.column, hit.row)) ?? null;
  const cellDatum = (hit: DsmHit): DependencyMatrixCellDatum => ({
    kind: "cell",
    id: dsmCellKey(hit.row, hit.column),
    ...hit,
  });
  const select = (hit: DsmHit | null) => {
    setOwnSelected(hit ? dsmCellKey(hit.row, hit.column) : null);
    onSelect?.(hit ? cellDatum(hit) : null);
  };

  // Square cells as wide as the page allows; rows never shorter than a name needs.
  const names = width > 0 && width < PHONE ? PHONE_NAMES : NAMES;
  const room = width - names;
  const fit = room / Math.max(1, slots.length);
  // Too narrow for every cell at its smallest: the grid shows the columns that fit, and pans.
  const narrow = width > 0 && fit < MIN_CELL;
  const cell = width > 0 ? categoryBand(room, slots.length, MIN_CELL, MAX_CELL) : MAX_CELL;
  const rowHeight = Math.max(MIN_ROW, Math.round(cell));
  const plotWidth = narrow ? room : width > 0 ? slots.length * cell : undefined;
  const columnView = narrow ? dsmColumnView(panned, room / MIN_CELL, slots.length) : undefined;
  const counted = showCounts && cell >= 18;

  const rows = useMemo(
    (): ReadonlyArray<DsmRow> => [
      ...Array.from({ length: HEADER_LINES }, (_, line): DsmRow => ({ kind: "header", line })),
      ...slots.map((_, slot): DsmRow => ({ kind: "slot", slot })),
    ],
    [slots],
  );
  // Each folder's span of slots, for its block on the diagonal and its name over the columns.
  const spans = useMemo(() => {
    const found: Array<{ group: string; from: number; to: number; open: boolean }> = [];
    slots.forEach((slot, at) => {
      const last = found.at(-1);
      if (last && last.group === slot.group) {
        last.to = at + 1;
      } else {
        found.push({ group: slot.group, from: at, to: at + 1, open: slot.item === null });
      }
    });
    return found;
  }, [slots]);
  // Each folder's name over its columns, kept inside the plot as it pans.
  const folderNames = useMemo(
    (): ChartCategorySpec => ({
      type: "category",
      categories: spans.map(({ group, from, to }) => ({ id: group, label: group, from, to })),
      side: "top",
      align: "start",
    }),
    [spans],
  );

  const layout: ChartRowsLayout<DsmRow, DsmHit> = useCallback(
    (laidOut, first, frame) => {
      const marks: Array<ChartMark<DsmHit>> = [];
      const top = (slot: number) => (HEADER_LINES + slot) * frame.rowHeight;
      // An open folder's block along the diagonal, behind its cells.
      for (const span of spans) {
        if (span.open) {
          marks.push({
            kind: "rect",
            x: span.from,
            y: top(span.from),
            w: span.to - span.from,
            h: (span.to - span.from) * frame.rowHeight,
            stroke: "grid",
            lineWidth: 1,
            radius: RADIUS,
            fades: false,
            layer: "back",
          });
        }
      }
      laidOut.forEach((line, offset) => {
        if (line.kind === "header") {
          return;
        }
        const slot = slots[line.slot];
        if (!slot || slot.item === null) {
          return;
        }
        const y = (first + offset) * frame.rowHeight;
        // The diagonal: a module against itself.
        marks.push({
          kind: "rect",
          x: line.slot,
          y,
          w: 1,
          h: frame.rowHeight,
          inset: 0.5,
          radius: RADIUS,
          fill: "grid",
          fades: false,
        });
        for (const hit of byRow.get(slot.item) ?? []) {
          marks.push({
            kind: "rect",
            id: dsmCellKey(hit.row, hit.column),
            datum: hit,
            x: hit.column.slot,
            y,
            w: 1,
            h: frame.rowHeight,
            inset: 0.5,
            radius: RADIUS,
            minWidth: 1,
            fill: cellPaint(hit.cell, max),
            stroke: hit.cell.upward && !hit.cell.cycle ? "slow" : undefined,
            lineWidth: hit.cell.upward && !hit.cell.cycle ? 1.5 : undefined,
            label: counted
              ? { text: numbers.compact(hit.cell.count), font: "ui", align: "center" }
              : undefined,
            // The crosshair dims the grid instead, so the hovered row and column stay readable.
            fades: false,
          });
        }
      });
      return marks;
    },
    [slots, spans, byRow, max, counted, numbers],
  );

  const toggleGroup = (group: string) => {
    const next = new Set(collapsed);
    if (next.has(group)) {
      next.delete(group);
    } else {
      next.add(group);
    }
    setCollapsed(next);
  };
  const openGroups = spans.filter((span) => span.open).length;
  const groupAction = (item: DsmItem): Action => ({
    group: "other",
    label: item.kind === "group" ? `Expand ${item.group}` : `Collapse ${item.group}`,
    icon: item.kind === "group" ? ArrowsOutLineVerticalIcon : ArrowsInLineVerticalIcon,
    onSelect: () => toggleGroup(item.group),
  });
  const cellActions = (hit: DsmHit): ReadonlyArray<Action> => {
    const reverse = reverseOf(hit);
    return [
      ...(reverse
        ? [
            {
              group: "primary" as const,
              label: "Go to the other way round",
              icon: ArrowsLeftRightIcon,
              onSelect: () => select(reverse),
            },
          ]
        : []),
      ...(actions?.(cellDatum(hit)) ?? []),
      groupAction(hit.row),
      ...(hit.column.group === hit.row.group ? [] : [groupAction(hit.column)]),
      copyAction("dependency", `${hit.row.id} → ${hit.column.id}`),
    ];
  };
  const chartActions = (): ReadonlyArray<Action> => [
    {
      group: "other",
      label: order === "name" ? "Order by layers" : "Order by name",
      icon: order === "name" ? StackIcon : SortAscendingIcon,
      onSelect: () => setOrder(order === "name" ? "layers" : "name"),
    },
    ...(openGroups > 0
      ? [
          {
            group: "other" as const,
            label: "Collapse every folder",
            icon: ArrowsInLineVerticalIcon,
            onSelect: () => setCollapsed(new Set(spans.map((span) => span.group))),
          },
        ]
      : []),
    ...(openGroups < spans.length
      ? [
          {
            group: "other" as const,
            label: "Expand every folder",
            icon: ArrowsOutLineVerticalIcon,
            onSelect: () => setCollapsed(new Set()),
          },
        ]
      : []),
    {
      group: "other",
      label: showCounts ? "Hide counts" : "Show counts",
      icon: HashIcon,
      onSelect: () => setShowCounts(!showCounts),
    },
    ...(cycles.length > 0
      ? [
          copyAction(
            "cycles",
            cycles.map((cycle) => cycle.map((id) => labelOf.get(id) ?? id).join(", ")).join("\n"),
          ),
        ]
      : []),
  ];

  const upward = cells.filter((each) => each.upward).length;
  const total = dependencies.length;
  const groupCount = new Set(modules.map((module) => module.group)).size;
  const summary = [
    `${numbers.count(modules.length, "module")} in ${numbers.count(groupCount, "folder")}, with ${numbers.count(total, "dependency", "dependencies")}.`,
    cycles.length === 0
      ? "No cycles."
      : `${numbers.count(cycles.length, "cycle")}, through ${numbers.count(inCycle.size, "module")}; the largest is ${(cycles[0] ?? []).map((id) => labelOf.get(id) ?? id).join(", ")}.`,
    order === "layers"
      ? upward === 0
        ? "Ordered by layers, nothing points upward."
        : `Ordered by layers, ${numbers.count(upward, "cell")} ${upward === 1 ? "points" : "point"} upward.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const words = (hit: DsmHit) =>
    `${hit.row.label} depends on ${hit.column.label}, ${numbers.number(hit.cell.count)} ${unit}${hit.cell.cycle ? ", in a cycle" : ""}${hit.cell.upward ? ", upward" : ""}`;

  const lit = (item: number) =>
    hovered?.cell.row === item ||
    hovered?.cell.column === item ||
    selected?.cell.row === item ||
    selected?.cell.column === item;
  const name = (line: DsmRow): ReactNode => {
    if (line.kind === "header") {
      return line.line === 1 ? (
        <Text c="dimmed" truncate style={{ fontSize: "var(--graffiti-chart-font-size)" }}>
          Rows depend on columns
        </Text>
      ) : null;
    }
    const slot = slots[line.slot];
    if (!slot) {
      return null;
    }
    const item = slot.item === null ? null : items[slot.item];
    if (slot.kind === "group") {
      const open = slot.item === null;
      const members = modules.filter((module) => module.group === slot.group);
      const looping = members.filter((module) => inCycle.has(module.id)).length;
      const Caret = open ? CaretDownIcon : CaretRightIcon;
      return (
        <ChartButton
          onClick={() => toggleGroup(slot.group)}
          aria-expanded={open}
          aria-label={`${open ? "Collapse" : "Expand"} ${slot.group}, ${numbers.count(members.length, "module")}`}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            width: "100%",
            height: "100%",
            paddingInline: 4,
            marginInlineEnd: 8,
            borderRadius: "var(--graffiti-chart-radius)",
            cornerShape: "squircle",
            background: slot.item !== null && lit(slot.item) ? paintCss("hover") : undefined,
          }}
        >
          <Caret size={10} weight="bold" style={{ flex: "none" }} />
          <FolderSimpleIcon
            size={12}
            weight="bold"
            color="var(--graffiti-chart-axis)"
            style={{ flex: "none" }}
          />
          <Text
            fw={600}
            truncate
            style={{ flex: 1, minWidth: 0, fontSize: "var(--graffiti-chart-font-size)" }}
          >
            {slot.group}
          </Text>
          {looping > 0 ? <CycleCount count={looping} /> : null}
          <Text c="dimmed" style={{ flex: "none", fontSize: "var(--graffiti-chart-font-size)" }}>
            {numbers.number(members.length)}
          </Text>
        </ChartButton>
      );
    }
    if (!item) {
      return null;
    }
    const ups = (byRow.get(slot.item ?? -1) ?? []).filter((hit) => hit.cell.upward).length;
    const moduleActions = (): ReadonlyArray<Action> => [
      ...(actions?.({ kind: "module", id: item.id, module: item }) ?? []),
      groupAction(item),
      copyAction("module", item.id),
    ];
    return (
      <ContextMenu actions={moduleActions} label="Module">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            width: "100%",
            height: "100%",
            paddingInline: "22px 4px",
            marginInlineEnd: 8,
            borderRadius: "var(--graffiti-chart-radius)",
            cornerShape: "squircle",
            background: slot.item !== null && lit(slot.item) ? paintCss("hover") : undefined,
          }}
        >
          <Text
            ff="monospace"
            truncate
            style={{ flex: 1, minWidth: 0, fontSize: "var(--graffiti-chart-font-size)" }}
          >
            {item.label}
          </Text>
          {inCycle.has(item.id) ? (
            // The cycle's icon, not only a red dot, so it reads without color and to screen readers.
            <ArrowsClockwiseIcon
              role="img"
              aria-label="In a cycle"
              size={10}
              weight="bold"
              color={paintCss("error")}
              style={{ flex: "none" }}
            >
              <title>In a cycle</title>
            </ArrowsClockwiseIcon>
          ) : null}
          {ups > 0 ? (
            <Text
              fw={600}
              style={{
                display: "flex",
                alignItems: "center",
                flex: "none",
                fontSize: "var(--graffiti-chart-font-size)",
                color: paintCss("slow"),
              }}
            >
              <ArrowUpIcon size={10} weight="bold" />
              {numbers.number(ups)}
            </Text>
          ) : null}
        </div>
      </ContextMenu>
    );
  };

  const navigate = (hit: DsmHit, direction: "left" | "right" | "up" | "down"): string | null => {
    const across = direction === "left" || direction === "right";
    const step = direction === "right" || direction === "down" ? 1 : -1;
    const here = across ? hit.column.slot : hit.row.slot;
    let best: DsmHit | null = null;
    for (const other of byKey.values()) {
      const same = across ? other.cell.row === hit.cell.row : other.cell.column === hit.cell.column;
      const at = across ? other.column.slot : other.row.slot;
      if (same && (at - here) * step > 0) {
        const bestAt = best ? (across ? best.column.slot : best.row.slot) : null;
        if (bestAt === null || Math.abs(at - here) < Math.abs(bestAt - here)) {
          best = other;
        }
      }
    }
    return best ? dsmCellKey(best.row, best.column) : null;
  };

  return (
    <ChartCardOrBare card={named.card} actions={chartActions}>
      <ChartLegend
        align="start"
        items={[
          {
            id: "depends",
            label: "Dependencies",
            color: paintCss({ heat: 0.7 }),
            value: numbers.compact(total),
          },
          {
            id: "cycle",
            label: "In a cycle",
            color: paintCss("error"),
            value: numbers.number(cycles.length),
          },
          ...(order === "layers"
            ? [
                {
                  id: "upward",
                  label: "Points upward",
                  color: paintCss("slow"),
                  value: numbers.number(upward),
                },
              ]
            : []),
        ]}
      />
      <div ref={box}>
        <ChartRows<DsmRow, DsmHit>
          label={named.label}
          summary={summary}
          rows={rows}
          rowKey={(line) => (line.kind === "header" ? `header:${line.line}` : `slot:${line.slot}`)}
          rowHeight={rowHeight}
          maxHeight={maxHeight}
          width={plotWidth}
          x={{
            domain: [0, Math.max(1, slots.length)],
            zoom: true,
            maxZoom: Math.max(1, slots.length / 8),
          }}
          view={{ x: columnView }}
          onViewChange={(next) => setPanned(next.x)}
          drag={narrow ? "pan" : undefined}
          onFocusMark={(_id, extent) => {
            // The keys moved onto a cell out of view: pan just far enough to show it.
            const to =
              columnView && extent
                ? scrollToShow(
                    columnView[0],
                    columnView[1] - columnView[0],
                    extent.x,
                    extent.x + extent.w,
                  )
                : null;
            if (columnView && to !== null) {
              setPanned([to, to + columnView[1] - columnView[0]]);
            }
          }}
          layout={layout}
          name={name}
          nameWidth={names}
          stackNames={false}
          rowOf={(id) => {
            const hit = byKey.get(id);
            return hit ? HEADER_LINES + hit.row.slot : -1;
          }}
          selected={selected ? selectedKey : null}
          onSelect={select}
          onHover={setHovered}
          onActivate={select}
          navigate={navigate}
          describe={words}
          tooltip={(hit) => {
            const reverse = reverseOf(hit);
            return {
              label: `${hit.row.label} depends on ${hit.column.label}`,
              items: [
                {
                  id: "count",
                  label: unit.charAt(0).toUpperCase() + unit.slice(1),
                  value: numbers.number(hit.cell.count),
                  color: paintCss(cellPaint(hit.cell, max)),
                },
                ...(hit.cell.cycle
                  ? [
                      {
                        id: "cycle",
                        label: "In a cycle",
                        icon: ArrowsClockwiseIcon,
                        color: paintCss("error"),
                      },
                    ]
                  : []),
                ...(hit.cell.upward
                  ? [
                      {
                        id: "upward",
                        label: "Points upward",
                        icon: ArrowUpIcon,
                        color: paintCss("slow"),
                        note: `By layers, ${hit.column.label} comes after ${hit.row.label}`,
                      },
                    ]
                  : []),
                ...(reverse
                  ? [
                      {
                        id: "reverse",
                        label: "The other way round",
                        icon: ArrowsLeftRightIcon,
                        value: numbers.number(reverse.cell.count),
                      },
                    ]
                  : []),
              ],
            };
          }}
          actions={cellActions}
          chartActions={chartActions}
          link={(hit): LinkedThing => ({
            kind: "cell",
            id: dsmCellKey(hit.row, hit.column),
            label: `${hit.row.label} depends on ${hit.column.label}`,
            refs: [...hit.row.members, ...hit.column.members],
          })}
          overlay={(ctx, transform, theme) => {
            const focus = hovered ?? selected;
            if (!focus) {
              return;
            }
            // The crosshair: everything outside the cell's row and column fades back.
            const top = transform.y(HEADER_LINES * rowHeight);
            const bottom = transform.y((HEADER_LINES + slots.length) * rowHeight);
            const rowTop = transform.y((HEADER_LINES + focus.row.slot) * rowHeight);
            const rowBottom = transform.y((HEADER_LINES + focus.row.slot + 1) * rowHeight);
            const left = transform.x(focus.column.slot);
            const right = transform.x(focus.column.slot + 1);
            if (hovered) {
              ctx.fillStyle = theme.paint("panel");
              ctx.globalAlpha = 0.5;
              for (const [y0, y1] of [
                [top, rowTop],
                [rowBottom, bottom],
              ] as const) {
                ctx.fillRect(0, y0, left, y1 - y0);
                ctx.fillRect(right, y0, transform.width - right, y1 - y0);
              }
              ctx.globalAlpha = 1;
            }
            // The cell the other way round, mirrored across the diagonal, dashed.
            const reverse = reverseOf(focus);
            if (reverse) {
              const x0 = transform.x(reverse.column.slot);
              const y0 = transform.y((HEADER_LINES + reverse.row.slot) * rowHeight);
              ctx.strokeStyle = theme.paint("text");
              ctx.lineWidth = 1.5;
              ctx.setLineDash([3, 2]);
              ctx.strokeRect(
                x0 + 0.75,
                y0 + 0.75,
                transform.x(reverse.column.slot + 1) - x0 - 1.5,
                rowHeight - 1.5,
              );
              ctx.setLineDash([]);
            }
          }}
        >
          {(transform) => (
            <Box style={{ pointerEvents: "none" }}>
              <ChartCategoryNames
                axis="x"
                spec={folderNames}
                transform={transform}
                size={rowHeight}
                style={{ position: "absolute", top: transform.y(0) }}
              />
              {hovered ? (
                <ChartCategoryPill
                  center={transform.x(hovered.column.slot + 0.5)}
                  top={transform.y(rowHeight)}
                  width={transform.width}
                  edge={40}
                >
                  {hovered.column.label}
                </ChartCategoryPill>
              ) : null}
            </Box>
          )}
        </ChartRows>
      </div>
      {selected ? (
        <DependencyDetail
          hit={selected}
          unit={unit}
          labelOf={(id) => labelOf.get(id) ?? id}
          count={(value) => numbers.number(value)}
          cycle={cycles.find((each) =>
            selected.cell.dependencies.some(
              (dep) => each.includes(dep.from) && each.includes(dep.to),
            ),
          )}
        />
      ) : null}
    </ChartCardOrBare>
  );
}

/** A cell's fill: shaded by how much it depends, or red when it's part of a cycle. */
function cellPaint(cell: DsmCell, max: number): ChartPaint {
  // A cycle is a yes or no, so its cells are solid red at any count, on a light card or a dark one.
  return cell.cycle ? "error" : { heat: dsmShade(cell.count, max) };
}

/** A count of modules in a cycle, in red with the cycle's icon. */
function CycleCount({ count }: { count: number }): ReactElement {
  return (
    <Text
      fw={600}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 2,
        flex: "none",
        fontSize: "var(--graffiti-chart-font-size)",
        color: paintCss("error"),
      }}
    >
      <ArrowsClockwiseIcon size={10} weight="bold" />
      {count}
    </Text>
  );
}

/** The selected cell under the grid: what depends on what, and the module pairs it adds up. */
function DependencyDetail({
  hit,
  unit,
  labelOf,
  count,
  cycle,
}: {
  hit: DsmHit;
  unit: string;
  labelOf: (id: string) => string;
  count: (value: number) => string;
  cycle: ReadonlyArray<string> | undefined;
}): ReactElement {
  const shown = hit.cell.dependencies.slice(0, 6);
  return (
    <Stack gap={6} aria-live="polite">
      <Text fz="sm">
        <Text span fw={600} ff="monospace" inherit>
          {hit.row.label}
        </Text>{" "}
        depends on{" "}
        <Text span fw={600} ff="monospace" inherit>
          {hit.column.label}
        </Text>
        , {count(hit.cell.count)} {unit}.
      </Text>
      {cycle ? (
        <Group gap={6} wrap="nowrap">
          <ArrowsClockwiseIcon size={14} weight="bold" color={paintCss("error")} />
          <Text fz="xs" c="dimmed">
            In a cycle through {cycle.map(labelOf).join(", ")}.
          </Text>
        </Group>
      ) : null}
      {hit.cell.upward ? (
        <Group gap={6} wrap="nowrap">
          <ArrowUpIcon size={14} weight="bold" color={paintCss("slow")} />
          <Text fz="xs" c="dimmed">
            Points upward: by layers, {hit.column.label} comes after {hit.row.label}.
          </Text>
        </Group>
      ) : null}
      {hit.row.kind === "group" || hit.column.kind === "group" ? (
        <Stack gap={2}>
          {shown.map((dependency) => (
            <Text key={`${dependency.from}→${dependency.to}`} fz="xs" ff="monospace">
              {labelOf(dependency.from)} → {labelOf(dependency.to)}{" "}
              <Text span c="dimmed" inherit>
                {count(dependency.count)}
              </Text>
            </Text>
          ))}
          {hit.cell.dependencies.length > shown.length ? (
            <Text fz="xs" c="dimmed">
              and {count(hit.cell.dependencies.length - shown.length)} more
            </Text>
          ) : null}
        </Stack>
      ) : null}
    </Stack>
  );
}
