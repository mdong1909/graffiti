import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Text } from "@mantine/core";
import { EyeSlashIcon, FlowArrowIcon, FunnelIcon } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { copyAction } from "../core/actions.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame } from "../core/Chart.tsx";
import { formatCount, formatPercent } from "../core/format.ts";
import { useElementWidth } from "../core/internal/canvas.ts";
import { useChartSelection } from "../core/internal/chartState.ts";
import { markId } from "../core/internal/markId.ts";
import type { ChartDirection } from "../core/internal/sceneIndex.ts";
import type { ChartTheme } from "../core/internal/theme.ts";
import type { ChartTransform } from "../core/internal/transform.ts";
import { paintCss } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import { graphStep } from "../graph/graph.ts";
import type { GraphKeys } from "../graph/graph.ts";
import {
  SANKEY_MIN_SLOT,
  SANKEY_NODE_WIDTH,
  bandEdges,
  filterPaths,
  layoutSankey,
  linkKey,
  litAmounts,
} from "./internal/layout.ts";
import type {
  SankeyPlacedLink,
  SankeyColorBy,
  SankeyFilter,
  SankeyFocus,
  SankeyNode,
  SankeyPath,
  SankeyStage,
} from "./internal/layout.ts";

export type {
  SankeyColorBy,
  SankeyFilter,
  SankeyFocus,
  SankeyNode,
  SankeyPath,
  SankeyStage,
} from "./internal/layout.ts";

/** How a sankey writes its values: as amounts, or as shares of the whole. */
export type SankeyValuesAs = "count" | "share";

/**
 * What a mark in a sankey is, as `onSelect` and `actions` hand it back: one of your nodes, or the
 * band between two of them, with the amount through it. `id` is the chart's own, so
 * `selected={datum.id}` finds the mark again.
 */
export type SankeyDatum =
  | {
      readonly kind: "node";
      readonly id: string;
      readonly node: SankeyNode;
      readonly value: number;
    }
  | {
      readonly kind: "link";
      readonly id: string;
      readonly from: SankeyNode;
      readonly to: SankeyNode;
      /** Every band between the two nodes, whatever color each takes. */
      readonly value: number;
    };

/** What a datum lights, shows alone, or hides. */
function focusOf(datum: SankeyDatum): SankeyFocus {
  return datum.kind === "node"
    ? { kind: "node", id: datum.node.id }
    : { kind: "link", from: datum.from.id, to: datum.to.id };
}

/** A datum's name: its node's, or "from to to" for a band. */
function titleOf(datum: SankeyDatum): string {
  return datum.kind === "node" ? datum.node.label : `${datum.from.label} to ${datum.to.label}`;
}

/** A band's mark id, from its ends and the node whose color it takes. */
function bandId(link: SankeyPlacedLink): string {
  return markId("link", linkKey(link.from.id, link.to.id, link.tone.id));
}

/** A filter that leaves every flow in. */
export const EVERY_FLOW: SankeyFilter = { only: null, hidden: [] };

/** Room right of the last stage for its labels. */
const LABEL_ROOM = 150;
/** The narrowest it draws; a narrower card scrolls it sideways, headings and all. */
const MIN_WIDTH = 680;
const HEADING = 18;

export type SankeyProps = ChartCardOrLabel & {
  /** The stages amounts run through, left to right. */
  stages: ReadonlyArray<SankeyStage>;
  /** Every path through the stages and its amount. */
  paths: ReadonlyArray<SankeyPath>;
  /** What the amounts count: "tokens", "requests a second". */
  unit: string;
  height?: number | undefined;
  colorBy?: SankeyColorBy | undefined;
  valuesAs?: SankeyValuesAs | undefined;
  /** The flows left out. Without `onFilterChange`, marks offer no Show only or Hide. */
  filter?: SankeyFilter | undefined;
  onFilterChange?: ((filter: SankeyFilter) => void) | undefined;
  /** The menu over the chart, also in its card's ⋯. */
  chartActions?: (() => ReadonlyArray<Action>) | undefined;
  /** Menu items for a node or a band, beside the chart's own. */
  actions?: ((datum: SankeyDatum) => ReadonlyArray<Action>) | undefined;
  /** The selected mark's id (`SankeyDatum["id"]`), when you keep it. */
  selected?: string | null | undefined;
  /** The mark selected to start with, when the chart keeps its own selection. */
  initialSelected?: string | null | undefined;
  onSelect?: ((datum: SankeyDatum | null) => void) | undefined;
};

/**
 * How an amount flows through stages, each band as wide as its share: nodes in columns, ordered
 * so bands cross as little as possible. Hovering or selecting a node or band lights every flow
 * through it end to end. Stages run one way; there are no cycles.
 */
export function Sankey({
  stages,
  paths,
  unit,
  height = 240,
  colorBy = "source",
  valuesAs = "count",
  filter = EVERY_FLOW,
  onFilterChange,
  chartActions,
  actions: ownActions,
  selected: selectedProp,
  initialSelected,
  onSelect,
  ...named
}: SankeyProps): ReactElement {
  const { card, label } = resolveChartCard(named, { icon: FlowArrowIcon, color: "teal" });
  const clock = useTimeClock();
  const [box, measured] = useElementWidth<HTMLDivElement>();
  const width = Math.max(MIN_WIDTH, measured);
  const shown = useMemo(() => filterPaths(paths, filter), [paths, filter]);
  const total = useMemo(() => paths.reduce((sum, path) => sum + path.value, 0), [paths]);
  const plot = useMemo(
    () => layoutSankey(stages, shown, width - LABEL_ROOM, height, colorBy),
    [stages, shown, width, height, colorBy],
  );
  const nodes = useMemo(() => plot.columns.flat(), [plot]);
  // Your own nodes by id, to hand back rather than the layout's copies.
  const given = useMemo(
    () => new Map(stages.flatMap((stage) => stage.nodes.map((node) => [node.id, node]))),
    [stages],
  );
  const [hovered, setHovered] = useState<SankeyFocus | null>(null);
  const [selected, setSelected] = useChartSelection(selectedProp, initialSelected);
  // What the selected mark lights, read back from its id so a selection given as one lights too.
  const selectedFocus = useMemo((): SankeyFocus | null => {
    if (selected === null) {
      return null;
    }
    const node = nodes.find((each) => markId("node", each.id) === selected);
    if (node) {
      return { kind: "node", id: node.id };
    }
    const link = plot.links.find((each) => bandId(each) === selected);
    return link ? { kind: "link", from: link.from.id, to: link.to.id } : null;
  }, [selected, nodes, plot]);
  const focus = hovered ?? selectedFocus;
  const lit = useMemo(
    () => (focus ? litAmounts(shown, focus, colorBy) : null),
    [focus, shown, colorBy],
  );
  const format = (value: number) =>
    valuesAs === "share"
      ? formatPercent(value / total, clock.region)
      : formatCount(value, clock.region);

  const layout = useCallback(
    (_frame: ChartFrame): ReadonlyArray<ChartMark<SankeyDatum>> => {
      const marks: Array<ChartMark<SankeyDatum>> = [];
      const pairTotals = new Map<string, number>();
      for (const link of plot.links) {
        const pair = markId(link.from.id, link.to.id);
        pairTotals.set(pair, (pairTotals.get(pair) ?? 0) + link.value);
      }
      // Nodes first, so the arrow keys start on one; bands never overlap them.
      for (const node of nodes) {
        marks.push({
          kind: "rect",
          id: markId("node", node.id),
          datum: {
            kind: "node",
            id: markId("node", node.id),
            node: given.get(node.id) ?? node,
            value: node.value,
          },
          x: plot.columnX[node.column] ?? 0,
          w: SANKEY_NODE_WIDTH,
          y: node.y,
          h: node.height,
          radius: 3,
          fill: node.color,
        });
      }
      for (const link of plot.links) {
        const x0 = (plot.columnX[link.from.column] ?? 0) + SANKEY_NODE_WIDTH;
        const x1 = plot.columnX[link.to.column] ?? 0;
        const id = bandId(link);
        const band = bandEdges(x0, x1, link.y0, link.y1, Math.max(0.5, link.value * plot.scale));
        marks.push({
          kind: "path",
          id,
          datum: {
            kind: "link",
            id,
            from: given.get(link.from.id) ?? link.from,
            to: given.get(link.to.id) ?? link.to,
            value: pairTotals.get(markId(link.from.id, link.to.id)) ?? link.value,
          },
          points: band.top,
          close: { along: band.bottom },
          fill: link.tone.color,
          opacity: 0.32,
        });
      }
      return marks;
    },
    [plot, nodes, given],
  );

  // What flows through the focus lights its nodes, through `related`, so hovering relights the
  // marks without laying them out again; every band fades, and the overlay draws the part of each
  // band that flows through it.
  const related = (datum: SankeyDatum) =>
    [...litAmounts(shown, focusOf(datum), colorBy).nodes.keys()].map((id) => markId("node", id));
  const overlay = (ctx: CanvasRenderingContext2D, t: ChartTransform, theme: ChartTheme) => {
    if (!lit) {
      return;
    }
    ctx.globalAlpha = 0.65;
    for (const link of plot.links) {
      const part = lit.links.get(linkKey(link.from.id, link.to.id, link.tone.id))?.value ?? 0;
      if (part <= 0) {
        continue;
      }
      const x0 = (plot.columnX[link.from.column] ?? 0) + SANKEY_NODE_WIDTH;
      const x1 = plot.columnX[link.to.column] ?? 0;
      const band = bandEdges(x0, x1, link.y0, link.y1, part * plot.scale);
      ctx.beginPath();
      for (const [x, y] of [...band.top, ...band.bottom.toReversed()]) {
        ctx.lineTo(t.x(x), t.y(y));
      }
      ctx.closePath();
      ctx.fillStyle = theme.paint(link.tone.color);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const actions = (datum: SankeyDatum): ReadonlyArray<Action> => {
    const copy = copyAction("value", format(datum.value));
    const own = ownActions?.(datum) ?? [];
    if (!onFilterChange) {
      return [...own, copy];
    }
    return [
      ...own,
      {
        group: "primary",
        label: "Show only this flow",
        icon: FunnelIcon,
        onSelect: () => onFilterChange({ ...filter, only: focusOf(datum) }),
      },
      copy,
      {
        group: "other",
        label: "Hide this",
        icon: EyeSlashIcon,
        onSelect: () => onFilterChange({ ...filter, hidden: [...filter.hidden, focusOf(datum)] }),
      },
    ];
  };

  // The arrow keys walk the nodes and the bands between them: up and down within a stage, left to
  // the nearest node in the stage before, and right onto a node's first band, then along it.
  const keys: GraphKeys<SankeyPlacedLink> = {
    out: (id) => plot.links.filter((link) => link.from.id === id).sort((a, b) => a.y0 - b.y0),
    ends: (link) => ({ from: link.from.id, to: link.to.id }),
    nodeId: (id) => markId("node", id),
    edgeId: bandId,
    nodeStep: (id, direction) => {
      const current = nodes.find((node) => node.id === id);
      if (!current) {
        return null;
      }
      if (direction === "up" || direction === "down") {
        const column = plot.columns[current.column] ?? [];
        const next = column[column.indexOf(current) + (direction === "down" ? 1 : -1)];
        return next ? markId("node", next.id) : null;
      }
      const column = plot.columns[current.column + (direction === "right" ? 1 : -1)] ?? [];
      const next = [...column].sort(
        (a, b) => Math.abs(a.y - current.y) - Math.abs(b.y - current.y),
      )[0];
      return next ? markId("node", next.id) : null;
    },
  };
  const navigate = (datum: SankeyDatum, direction: ChartDirection) => {
    if (datum.kind === "node") {
      return graphStep(keys, { node: datum.node.id }, direction);
    }
    const band = plot.links.find((link) => keys.edgeId(link) === datum.id);
    return band ? graphStep(keys, { edge: band }, direction) : null;
  };

  const largest = plot.links.reduce<(typeof plot.links)[number] | null>(
    (best, link) => (best && best.value >= link.value ? best : link),
    null,
  );
  const summary = `${formatCount(total, clock.region)} ${unit} from ${stages[0]?.label ?? ""} to ${stages.at(-1)?.label ?? ""}, through ${nodes.length} nodes${largest ? `; the widest band is ${largest.from.label} to ${largest.to.label}, ${format(largest.value)}` : ""}.`;

  return (
    <ChartCardOrBare card={card} actions={chartActions}>
      <Box ref={box} style={{ overflowX: "auto", overflowY: "hidden" }}>
        {/* The headings scroll with the plot, so each stays over its stage on a phone. */}
        <Box style={{ position: "relative", width, height: HEADING }}>
          {stages.map((stage, index) => (
            <Text
              key={stage.label}
              fz="xs"
              c="dimmed"
              fw={600}
              style={{ position: "absolute", left: plot.columnX[index] ?? 0, top: 0 }}
            >
              {stage.label}
            </Text>
          ))}
        </Box>
        <Chart<SankeyDatum>
          label={label}
          summary={summary}
          width={width}
          height={plot.height + 4}
          x={{ domain: [0, width] }}
          y={{ domain: [-2, plot.height + 2], direction: "down" }}
          layout={layout}
          describe={(datum) => `${titleOf(datum)}, ${format(datum.value)} ${unit}`}
          tooltip={(datum) => ({
            label: titleOf(datum),
            items: [
              {
                id: "value",
                label: unit,
                value: formatCount(datum.value, clock.region),
                color: paintCss(datum.kind === "node" ? datum.node.color : datum.from.color),
              },
              {
                id: "share",
                label: "Share of all",
                value: formatPercent(datum.value / total, clock.region),
              },
            ],
          })}
          actions={actions}
          chartActions={chartActions}
          link={(datum) => ({
            kind: "node",
            id: JSON.stringify(focusOf(datum)),
            label: titleOf(datum),
          })}
          selected={selected}
          onSelect={(datum) => {
            setSelected(datum?.id ?? null);
            onSelect?.(datum);
          }}
          onHover={(datum) => setHovered(datum ? focusOf(datum) : null)}
          related={related}
          overlay={overlay}
          navigate={navigate}
        >
          {(t) =>
            nodes.map((node) => {
              const left = t.x((plot.columnX[node.column] ?? 0) + SANKEY_NODE_WIDTH + 8);
              const middle = t.y(node.y + Math.max(SANKEY_MIN_SLOT, node.height) / 2);
              return (
                <Box
                  key={node.id}
                  style={{
                    position: "absolute",
                    left,
                    top: middle - 14,
                    lineHeight: "14px",
                    whiteSpace: "nowrap",
                    userSelect: "text",
                    opacity: lit && !lit.nodes.has(node.id) ? 0.35 : 1,
                    textShadow: HALO,
                  }}
                >
                  <Text fz={12} fw={600} lh="14px">
                    {node.label}
                  </Text>
                  <Text
                    fz={11}
                    lh="14px"
                    style={{ color: paintCss("axis"), fontVariantNumeric: "tabular-nums" }}
                  >
                    {format(node.value)}
                  </Text>
                </Box>
              );
            })
          }
        </Chart>
      </Box>
    </ChartCardOrBare>
  );
}

/** A ring of the card behind a label, so it reads over the bands, as an outline would. */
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
