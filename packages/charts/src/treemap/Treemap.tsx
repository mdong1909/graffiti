import "@mantine/core/styles/Breadcrumbs.layer.css";
import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Anchor, Breadcrumbs, Group, Text } from "@mantine/core";
import {
  CaretRightIcon,
  EyeIcon,
  EyeSlashIcon,
  MagnifyingGlassPlusIcon,
  SquaresFourIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { copyAction } from "../core/actions.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartTip } from "../core/Chart.tsx";
import { formatCount, formatPercent } from "../core/format.ts";
import { useElementWidth } from "../core/internal/canvas.ts";
import { useChartSelection, useChartState } from "../core/internal/chartState.ts";
import { chartFont, drawInsideText, fitText, squircle } from "../core/internal/draw.ts";
import type { ChartTheme } from "../core/internal/theme.ts";
import type { ChartTransform, ChartView } from "../core/internal/transform.ts";
import { inkOn, linePaint } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import { useKeptView } from "../graph/graph.ts";
import { initials } from "../internal/person.ts";
import {
  THUMBNAIL_SPACING,
  TREEMAP_BADGE_COLORS,
  TREEMAP_OUTLINES,
  TREEMAP_SPACING,
  layoutTreemap,
  marksIn,
  measureTree,
  nextTile,
  pinBoxes,
  relativeDepth,
  tileShow,
  treemapPaint,
  treemapPath,
  treemapScale,
  zoomTrail,
} from "./treemap.ts";
import type {
  TreemapBadge,
  TreemapMeasured,
  TreemapNode,
  TreemapPin,
  TreemapScale,
  TreemapSpacing,
  TreemapTile,
} from "./treemap.ts";

/** What the pointer can be on: a tile, or one of its pins. */
type TreemapDatum =
  | { readonly kind: "tile"; readonly tile: TreemapTile }
  | { readonly kind: "pin"; readonly tile: TreemapTile; readonly pin: TreemapPin };

/** Steps of zoom per doubling at which pins and group icons are placed again for their tiles' new size. */
const DETAIL_STEPS = 8;
/** How far in it zooms: far enough for the smallest file in a repository of 20,000. */
const MAX_ZOOM = 5000;
/** A label line's height at the chart's text size, for placing group icons before the theme is read. */
const LINE = 17;
/** The most pins a tile draws: who, which model, what state. */
const MAX_PINS = 3;
const FULL_VIEW: ChartView = { x: [0, 1], y: [0, 1] };

/** How a treemap is named: its card, or a label alone for screen readers, as "Checkout's code". */
export type TreemapProps = ChartCardOrLabel & {
  root: TreemapNode;
  height?: number | undefined;
  /** How a size reads in labels, the tooltip, and the breadcrumbs; keep it stable. Counts in the reader's numbers by default, short from 10,000. */
  format?: ((size: number) => string) | undefined;
  /** What a size counts, in the tooltip: "lines", "bytes". */
  unit: string;
  /** Names and sizes on tiles with room for them. */
  labels?: boolean | undefined;
  /** How many levels of folders open inside each other at once; zooming in opens the next. */
  levels?: number | undefined;
  /** A tile's own actions (Open, Show its changes), added to the shared ones. */
  actions?: ((node: TreemapNode, path: string) => ReadonlyArray<Action>) | undefined;
  /** The selected node's id, when the page keeps it; the treemap keeps its own otherwise. */
  selected?: string | null | undefined;
  /** The node selected to start with, when the treemap keeps its own selection. */
  initialSelected?: string | null | undefined;
  onSelect?: ((node: TreemapNode | null) => void) | undefined;
  /** Ids lit with a node while it's hovered or selected, the rest faded: what it imports and what imports it. */
  related?: ((node: TreemapNode) => Iterable<string>) | undefined;
  /** About 200 by 120: no labels, no pins, and nothing to point at. */
  thumbnail?: boolean | undefined;
  /**
   * Whether selecting a tile fades the rest; on by default. Off for a page that keeps the selection
   * for a detail panel and wants the other tiles bright.
   */
  selectionFades?: boolean | undefined;
};

/**
 * Nested sizes as nested tiles on one canvas: a repository, a bundle, a turn's changes, or who
 * owns what. Every tile is laid out once and zoom is a transform, so 20,000 files stay smooth;
 * folders open as they grow, and labels, badges, and pins show where they fit. Click a folder (or
 * Enter on it) to zoom in and a file to select it; the breadcrumbs, double-click on empty space,
 * and Show all go back out.
 */
export function Treemap({
  root,
  height = 440,
  format,
  unit,
  labels = true,
  levels = 3,
  actions,
  selected,
  initialSelected,
  onSelect,
  related,
  thumbnail = false,
  selectionFades,
  ...named
}: TreemapProps): ReactElement {
  const { card, label } = resolveChartCard(named, { icon: SquaresFourIcon, color: "orange" });
  const { region } = useTimeClock();
  const sizeOf = useMemo(
    () => format ?? ((size: number) => formatCount(size, region)),
    [format, region],
  );
  const [box, width] = useElementWidth<HTMLDivElement>();
  // What was hidden from one tree stays out of the next only if the page asks again.
  const [hidden, setHidden] = useChartState<ReadonlySet<string>>(() => new Set(), [root]);
  const tree = useMemo(() => measureTree(root, hidden), [root, hidden]);
  const spacing = thumbnail ? THUMBNAIL_SPACING : TREEMAP_SPACING;
  const tiles = useMemo(
    () => (width > 0 ? layoutTreemap(tree, width, height, levels, spacing) : []),
    [tree, width, height, levels, spacing],
  );
  const byId = useMemo(() => new Map(tiles.map((tile) => [tile.item.node.id, tile])), [tiles]);
  // Tiles with pins or a group icon, the only ones whose marks change with zoom.
  const placed = useMemo(
    () => tiles.filter((tile) => tile.item.node.icon || tile.item.node.pins?.length),
    [tiles],
  );
  // An app's own pin marks, rendered hidden so their SVG can be drawn on the canvas as images.
  const marks = useMemo(() => marksIn(root), [root]);
  const [markHost, setMarkHost] = useState<HTMLSpanElement | null>(null);
  // Each mark in a color as an SVG image's URL; the chart loads the image, keeps it, and redraws.
  const markUrl = useCallback(
    (mark: ReactNode, color: string): string | null => {
      const svg = markHost?.querySelector(`[data-treemap-mark="${marks.indexOf(mark)}"] svg`);
      return svg ? svgImageUrl(svg, color) : null;
    },
    [marks, markHost],
  );
  const [selectedId, setOwnSelected] = useChartSelection(selected, initialSelected);
  // The view someone zoomed to, kept with the tiles it was made for.
  const [view, setView] = useKeptView(FULL_VIEW, tiles);
  const trail = useMemo(() => zoomTrail(tiles, view), [tiles, view]);

  // Tiles are custom marks that decide as they draw whether they show, so zoom never lays them
  // out again.
  const tileMarks = useMemo(
    () =>
      tiles.map((tile): ChartMark<TreemapDatum> => ({
        kind: "custom",
        id: tile.item.node.id,
        datum: thumbnail ? undefined : { kind: "tile", tile },
        box: tile.rect,
        draw: (ctx, t, theme) =>
          drawTile(ctx, t, theme, tiles, tile, { levels, spacing, labels, thumbnail, sizeOf }),
        hit: (px, py, t) =>
          px >= t.x(tile.rect.x) &&
          px < t.x(tile.rect.x + tile.rect.w) &&
          py >= t.y(tile.rect.y) &&
          py < t.y(tile.rect.y + tile.rect.h) &&
          tileShow(tiles, tile, scaleOf(t), levels, spacing) !== "hidden",
      })),
    [tiles, levels, spacing, labels, thumbnail, sizeOf],
  );

  // Pins and group icons are sized in pixels, so they're placed again when the zoom moves a step,
  // or when a tile with some opens, closes, or shows.
  const detail = useCallback(
    (shown: ChartView) => {
      const scale = treemapScale(shown, width, height);
      let showing = 0;
      for (const tile of placed) {
        const show = tileShow(tiles, tile, scale, levels, spacing);
        showing =
          (showing * 31 + tile.index * 3 + (show === "open" ? 2 : show === "tile" ? 1 : 0)) %
          1_000_000_007;
      }
      return `${zoomStep(shown.x)}|${zoomStep(shown.y)}|${showing}`;
    },
    [placed, tiles, width, height, levels, spacing],
  );

  const layout = useCallback(
    (frame: ChartFrame): ReadonlyArray<ChartMark<TreemapDatum>> =>
      thumbnail
        ? tileMarks
        : [
            ...tileMarks,
            ...pinMarks(tiles, placed, treemapScale(frame.view, frame.width, frame.height), {
              levels,
              spacing,
              labels,
              markUrl,
            }),
          ],
    [tileMarks, tiles, placed, thumbnail, levels, spacing, labels, markUrl],
  );

  const select = (tile: TreemapTile | undefined) => {
    setOwnSelected(tile?.item.node.id ?? null);
    onSelect?.(tile?.item.node ?? null);
  };
  const zoomInto = (tile: TreemapTile) => {
    if (tile.item.children.length > 0) {
      const { x, y, w, h } = tile.content;
      setView({ x: [x, x + w], y: [y, y + h] });
    }
  };
  const share = (value: number) => formatPercent(value / Math.max(1, tree.value), region);

  const tileMenu = (tile: TreemapTile): ReadonlyArray<Action> => {
    const path = treemapPath(tile.item);
    return [
      ...(tile.item.children.length > 0
        ? [
            {
              group: "primary" as const,
              label: "Zoom in",
              icon: MagnifyingGlassPlusIcon,
              onSelect: () => zoomInto(tile),
            },
          ]
        : []),
      ...(actions?.(tile.item.node, path) ?? []),
      copyAction("path", path),
      {
        group: "other",
        label: "Hide this",
        icon: EyeSlashIcon,
        onSelect: () => setHidden((current) => new Set([...current, path])),
      },
    ];
  };

  const tip = (datum: TreemapDatum): ChartTip => {
    if (datum.kind === "pin") {
      return { label: datum.pin.tip, items: [] };
    }
    const { item } = datum.tile;
    return {
      label: treemapPath(item),
      items: [
        ...(item.node.note ? [{ id: "note", label: item.node.note }] : []),
        { id: "size", label: unit, value: sizeOf(item.value) },
        { id: "share", label: "Share of all", value: share(item.value) },
        ...(item.node.badges ?? []).map((badge, at) => ({ id: `badge-${at}`, label: badge.label })),
        ...(item.node.pins ?? []).map((pin, at) => ({ id: `pin-${at}`, label: pin.tip })),
      ],
    };
  };

  const describe = (datum: TreemapDatum) =>
    datum.kind === "pin"
      ? datum.pin.tip
      : `${treemapPath(datum.tile.item)}, ${sizeOf(datum.tile.item.value)} ${unit}, ${share(datum.tile.item.value)} of all`;

  const biggest = tree.children[0];
  const summary = `${formatCount(tiles.length, region)} tiles, ${sizeOf(tree.value)} ${unit} in all.${
    biggest
      ? ` The biggest is ${treemapPath(biggest)}, ${sizeOf(biggest.value)} ${unit}, ${share(biggest.value)} of all.`
      : ""
  }`;

  const showHidden = () => setHidden(new Set());
  const chartActions =
    hidden.size > 0
      ? (): ReadonlyArray<Action> => [
          {
            group: "other",
            label: `Show ${hidden.size} hidden`,
            icon: EyeIcon,
            onSelect: showHidden,
          },
        ]
      : undefined;
  const scaleNow = treemapScale(view, width, height);
  const chart =
    width > 0 ? (
      <Chart<TreemapDatum>
        label={label}
        summary={summary}
        width={width}
        height={height}
        x={{ domain: [0, 1], zoom: !thumbnail, maxZoom: MAX_ZOOM }}
        y={{ domain: [0, 1], zoom: !thumbnail, maxZoom: MAX_ZOOM, direction: "down" }}
        view={view}
        onViewChange={setView}
        layout={layout}
        detail={thumbnail ? undefined : detail}
        describe={describe}
        tooltip={tip}
        actions={(datum) => tileMenu(datum.tile)}
        chartActions={chartActions}
        selectionFades={selectionFades}
        related={related ? (datum) => litWith(tiles, byId, datum.tile, related) : undefined}
        link={(datum) => ({
          kind: "file",
          id: datum.tile.item.node.id,
          label: treemapPath(datum.tile.item),
          refs: [datum.tile.item.node.id],
        })}
        selected={selectedId}
        onSelect={(datum) => {
          if (!datum) {
            select(undefined);
          } else if (datum.kind === "tile" && datum.tile.item.children.length > 0) {
            zoomInto(datum.tile);
          } else {
            select(datum.tile);
          }
        }}
        onActivate={(datum) => zoomInto(datum.tile)}
        navigate={(datum, direction) => {
          const depth = relativeDepth(tiles, datum.tile, scaleNow);
          const candidates = tiles.filter(
            (tile) =>
              relativeDepth(tiles, tile, scaleNow) === depth &&
              tileShow(tiles, tile, scaleNow, levels, spacing) !== "hidden",
          );
          return nextTile(candidates, datum.tile, direction)?.item.node.id ?? null;
        }}
        style={{ borderRadius: "var(--mantine-radius-sm)" }}
      />
    ) : (
      <div style={{ height }} />
    );

  if (thumbnail) {
    return (
      <ChartCardOrBare card={card}>
        <div ref={box}>{chart}</div>
      </ChartCardOrBare>
    );
  }
  const crumbs: ReadonlyArray<TreemapMeasured> = [tree, ...trail.map((tile) => tile.item)];
  return (
    <ChartCardOrBare card={card} actions={chartActions}>
      <Group gap="xs" justify="space-between" wrap="nowrap">
        <Breadcrumbs
          component="nav"
          aria-label="Folder path"
          separator={<CaretRightIcon size={10} />}
          separatorMargin={6}
        >
          {crumbs.map((crumb, at) =>
            at === crumbs.length - 1 ? (
              <Text key={crumb.node.id} fz="xs" fw={600}>
                {crumb.node.name}{" "}
                <Text span fz="xs" c="dimmed">
                  {sizeOf(crumb.value)}
                </Text>
              </Text>
            ) : (
              <Anchor
                key={crumb.node.id}
                component="button"
                fz="xs"
                onClick={() => {
                  const target = trail[at - 1];
                  if (target) {
                    zoomInto(target);
                  } else {
                    setView(FULL_VIEW);
                  }
                }}
              >
                {crumb.node.name}
              </Anchor>
            ),
          )}
        </Breadcrumbs>
        {hidden.size > 0 ? (
          <Anchor component="button" fz="xs" onClick={showHidden}>
            <Group gap={4} wrap="nowrap">
              <EyeIcon size={12} />
              Show {hidden.size} hidden
            </Group>
          </Anchor>
        ) : null}
      </Group>
      <div ref={box}>{chart}</div>
      {marks.length > 0 ? (
        <span ref={setMarkHost} hidden aria-hidden>
          {marks.map((mark, at) => (
            // Marks are kept by identity, in the order the tree first uses them.
            <span key={at} data-treemap-mark={at}>
              {mark}
            </span>
          ))}
        </span>
      ) : null}
    </ChartCardOrBare>
  );
}

/** A view's zoom on one axis, in steps of `DETAIL_STEPS` per doubling. */
function zoomStep(interval: ChartView["x"]): number {
  return Math.round(Math.log2(1 / (interval[1] - interval[0])) * DETAIL_STEPS);
}

const scales = new WeakMap<ChartTransform, TreemapScale>();

/** The zoom a transform draws at, worked out once per transform rather than once per tile. */
function scaleOf(t: ChartTransform): TreemapScale {
  let scale = scales.get(t);
  if (!scale) {
    scale = { kx: t.kx, ky: t.ky, width: t.width, height: t.height };
    scales.set(t, scale);
  }
  return scale;
}

const svgUrls = new WeakMap<Element, Map<string, string>>();

/** An SVG drawn in `color` where it says `currentColor`, as a URL an image loads; made once. */
function svgImageUrl(svg: Element, color: string): string {
  const urls = svgUrls.get(svg) ?? new Map<string, string>();
  svgUrls.set(svg, urls);
  let url = urls.get(color);
  if (!url) {
    const named = svg.outerHTML.includes("xmlns=")
      ? svg.outerHTML
      : svg.outerHTML.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
    url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(named.replaceAll("currentColor", color))}`;
    urls.set(color, url);
  }
  return url;
}

/** A pin's id: one per pin, so related lighting reaches each. */
function pinId(tileId: string, at: number): string {
  return `${tileId}#pin${at}`;
}

/** What lights with a tile: it, what `related` names, every folder holding one, and their pins and icons. */
function litWith(
  tiles: ReadonlyArray<TreemapTile>,
  byId: ReadonlyMap<string, TreemapTile>,
  tile: TreemapTile,
  related: (node: TreemapNode) => Iterable<string>,
): Array<string> {
  const ids = new Set<string>();
  for (const id of [tile.item.node.id, ...related(tile.item.node)]) {
    for (let at = byId.get(id)?.index ?? -1; at !== -1; at = tiles[at]?.parent ?? -1) {
      const each = tiles[at];
      if (each) {
        ids.add(each.item.node.id);
      }
    }
  }
  return [...ids].flatMap((id) => [
    id,
    `${id}#icon`,
    ...Array.from({ length: MAX_PINS }, (_, at) => [pinId(id, at), `${pinId(id, at)}-text`]).flat(),
  ]);
}

interface TileLook {
  readonly levels: number;
  readonly spacing: TreemapSpacing;
  readonly labels: boolean;
  readonly thumbnail: boolean;
  readonly sizeOf: (size: number) => string;
}

/** Draws one tile as the sketch did: its fill, edge, and outline, then its name, size, note, and badges where they fit. */
function drawTile(
  ctx: CanvasRenderingContext2D,
  t: ChartTransform,
  theme: ChartTheme,
  tiles: ReadonlyArray<TreemapTile>,
  tile: TreemapTile,
  look: TileLook,
): void {
  const left = t.x(tile.rect.x);
  const top = t.y(tile.rect.y);
  const x = left + 0.5;
  const y = top + 0.5;
  const w = t.x(tile.rect.x + tile.rect.w) - left - 1;
  const h = t.y(tile.rect.y + tile.rect.h) - top - 1;
  if (w < 1 || h < 1) {
    return;
  }
  const scale = scaleOf(t);
  const show = tileShow(tiles, tile, scale, look.levels, look.spacing);
  if (show === "hidden") {
    return;
  }
  const { item } = tile;
  const { node } = item;
  const open = show === "open";
  // The chart's own fade, while something else is lit, comes in as the alpha.
  const fade = ctx.globalAlpha * (node.dim ? 0.3 : 1);
  const named = typeof item.color === "string";
  ctx.beginPath();
  squircle(ctx, x, y, w, h, open ? theme.radius * 2 : theme.radius);
  // Open folders are a quiet frame; files carry the color.
  ctx.globalAlpha =
    (open ? 0.35 : typeof item.color === "string" || "step" in item.color ? 1 : 0.7) * fade;
  const fill = open && !named ? "empty" : treemapPaint(item.color, "fill");
  ctx.fillStyle = theme.paint(fill);
  ctx.fill();
  if (w > 3 && h > 3) {
    ctx.strokeStyle = theme.paint(named ? treemapPaint(item.color, "edge") : "grid");
    ctx.globalAlpha = 0.45 * fade;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (node.outline && w > 6 && h > 6) {
    const outline = TREEMAP_OUTLINES[node.outline];
    ctx.beginPath();
    squircle(ctx, x + 1.5, y + 1.5, w - 3, h - 3, theme.radius);
    ctx.setLineDash(outline.dashed ? [4, 3] : []);
    ctx.strokeStyle = theme.paint(linePaint(outline.paint));
    ctx.lineWidth = look.thumbnail ? 1.5 : 2;
    ctx.globalAlpha = Math.max(fade, 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const line = theme.fontSize + 6;
  if (look.thumbnail || !look.labels || w <= theme.labelMin || h <= line) {
    return;
  }
  ctx.globalAlpha = fade < 1 ? 0.5 : 1;
  // A file's label takes the ink that reads on its fill; an open folder's frame is too faint to
  // need more than the theme's text.
  const ink = inkOn(open ? undefined : fill);
  const quiet = inkOn(open ? undefined : fill, true);
  const pinRoom = !open && node.pins?.length ? 22 : 0;
  // A top-level group's icon, a point mark of its own, sits before its name.
  const start = x + 5 + (open && node.icon && relativeDepth(tiles, tile, scale) === 0 ? 16 : 0);
  ctx.textAlign = "left";
  ctx.font = chartFont(theme, "ui", 600);
  const name = fitText(ctx, node.name, x + w - start - 5);
  if (name) {
    drawInsideText(ctx, theme, name, start, y + line / 2, ink);
    const used = ctx.measureText(name).width;
    ctx.font = chartFont(theme);
    const size = fitText(ctx, look.sizeOf(item.value), x + w - start - used - 10);
    if (size) {
      drawInsideText(ctx, theme, size, start + used + 5, y + line / 2, quiet);
    }
  }
  ctx.font = chartFont(theme);
  const note = !open && node.note && h > line * 2 + pinRoom ? fitText(ctx, node.note, w - 10) : "";
  if (note) {
    drawInsideText(ctx, theme, note, x + 5, y + line * 1.5, quiet);
  }
  const rows = note ? 2 : 1;
  if (!open && node.badges && h > line * (rows + 1) + pinRoom) {
    let chipLeft = x + 5;
    for (const badge of node.badges) {
      const used = chip(ctx, theme, badge, chipLeft, y + line * rows, x + w - chipLeft - 4);
      if (used === 0) {
        break;
      }
      chipLeft += used + 4;
    }
  }
}

/** A chip on canvas, like `Badge`: a squircle with its label; returns its width, or 0 if it didn't fit. */
function chip(
  ctx: CanvasRenderingContext2D,
  theme: ChartTheme,
  badge: TreemapBadge,
  x: number,
  y: number,
  room: number,
): number {
  const text = fitText(ctx, badge.label, room - 8);
  if (!text) {
    return 0;
  }
  const width = ctx.measureText(text).width + 8;
  const color = TREEMAP_BADGE_COLORS[badge.tone ?? "neutral"];
  ctx.beginPath();
  squircle(ctx, x, y, width, theme.fontSize + 4, theme.radius + 1);
  ctx.fillStyle = theme.paint({ color, part: "fill" });
  ctx.fill();
  drawInsideText(ctx, theme, text, x + 4, y + (theme.fontSize + 4) / 2, { color, part: "ink" });
  return width;
}

/**
 * Pins in each shown tile's lower left and icons in top-level groups' headers. Their sizes are in
 * pixels, so they're placed for one zoom; pins hang from the tile's bottom, so they stay inside it
 * until the next step places them again.
 */
function pinMarks(
  tiles: ReadonlyArray<TreemapTile>,
  placed: ReadonlyArray<TreemapTile>,
  scale: TreemapScale,
  look: Pick<TileLook, "levels" | "spacing" | "labels"> & {
    readonly markUrl: (mark: ReactNode, color: string) => string | null;
  },
): Array<ChartMark<TreemapDatum>> {
  const marks: Array<ChartMark<TreemapDatum>> = [];
  for (const tile of placed) {
    const { node } = tile.item;
    const show = tileShow(tiles, tile, scale, look.levels, look.spacing);
    const w = tile.rect.w * scale.kx - 1;
    const h = tile.rect.h * scale.ky - 1;
    if (
      show === "open" &&
      node.icon &&
      look.labels &&
      w > 36 &&
      h > LINE &&
      relativeDepth(tiles, tile, scale) === 0
    ) {
      marks.push({
        kind: "point",
        id: `${node.id}#icon`,
        fades: true,
        x: tile.rect.x + 11.5 / scale.kx,
        y: tile.rect.y + (LINE / 2 + 0.5) / scale.ky,
        // A point draws its icon at 1.25 times its radius: 12 pixels, as in the header.
        r: 12 / 1.25,
        icon: node.icon,
        iconPaint: "axis",
        layer: "front",
      });
    }
    if (show !== "tile" || !node.pins?.length) {
      continue;
    }
    const pins = node.pins.slice(0, MAX_PINS);
    pinBoxes({ x: 0, y: 0, w: w + 1, h: h + 1 }, pins.length).forEach((pinBox, at) => {
      const pin = pins[at];
      if (!pin) {
        return;
      }
      const id = pinId(node.id, at);
      const x = tile.rect.x + (pinBox.x + 0.5 + pinBox.w / 2) / scale.kx;
      const y = tile.rect.y + tile.rect.h - (h + 1 - pinBox.y - 0.5 - pinBox.h / 2) / scale.ky;
      const r = pinBox.w / 2;
      const base = { id, datum: { kind: "pin", tile, pin }, x, y, layer: "front" } as const;
      if ("mark" in pin) {
        // An app's own mark, drawn as it is on a ring in the panel's color.
        marks.push({
          id,
          datum: base.datum,
          layer: "front",
          kind: "custom",
          box: {
            x: x - r / scale.kx,
            y: y - r / scale.ky,
            w: (r * 2) / scale.kx,
            h: (r * 2) / scale.ky,
          },
          draw: (ctx, t, theme, pictures) => {
            const left = t.x(x) - r;
            const top = t.y(y) - r;
            ctx.beginPath();
            squircle(ctx, left - 1, top - 1, r * 2 + 2, r * 2 + 2, theme.radius + 1);
            ctx.fillStyle = theme.paint("panel");
            ctx.fill();
            const url = look.markUrl(pin.mark, theme.paint("text"));
            const image = url ? pictures.photo(url) : null;
            if (image) {
              ctx.beginPath();
              squircle(ctx, left, top, r * 2, r * 2, theme.radius);
              ctx.clip();
              ctx.drawImage(image, left, top, r * 2, r * 2);
            }
          },
        });
      } else if (pin.kind === "person") {
        // A ring in the panel's color keeps each pin apart from the tile under it.
        marks.push({
          ...base,
          kind: "point",
          r: r + 1,
          shape: "square",
          fill: { color: pin.color, part: "fill" },
          stroke: "panel",
          lineWidth: 2,
          photo: pin.avatar,
        });
        if (!pin.avatar) {
          marks.push({
            kind: "text",
            id: `${id}-text`,
            fades: true,
            x,
            y,
            dy: 0.5,
            text: initials(pin.name),
            align: "center",
            weight: 600,
            size: Math.round(pinBox.w * 0.5),
            fill: { color: pin.color, part: "ink" },
            layer: "front",
          });
        }
      } else if (pin.kind === "model") {
        marks.push({
          ...base,
          kind: "point",
          r: r + 1,
          shape: "square",
          fill: { color: pin.color },
          stroke: "panel",
          lineWidth: 2,
          icon: pin.icon,
          iconPaint: "panel",
        });
      } else {
        marks.push({
          ...base,
          kind: "point",
          r: r + 1,
          fill: "panel",
          icon: pin.icon,
          iconPaint: { color: pin.color },
        });
      }
    });
  }
  return marks;
}
