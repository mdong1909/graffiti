import type { Action } from "@graffiti/ui/actions";
import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { VisuallyHidden } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type {
  CSSProperties,
  KeyboardEvent,
  PointerEvent,
  ReactElement,
  ReactNode,
  Ref,
  RefObject,
} from "react";

import { ChartTooltip } from "../ChartTooltip.tsx";
import type { ChartTooltipItem } from "../ChartTooltip.tsx";
import type { ChartInterval } from "../internal/scale.ts";
import { resetZoomAction } from "./actions.ts";
import { axisTicks } from "./axes.ts";
import type { ChartAxisSpec } from "./axes.ts";
import { useAxisSyncModel } from "./axisSync.tsx";
import {
  chartPictures,
  iconId,
  prepareCanvas,
  useElementWidth,
  usePixelRatio,
  useThemeVersion,
} from "./internal/canvas.ts";
import { categoriesLit } from "./internal/category.ts";
import { ChartCategoryNames } from "./internal/ChartCategoryNames.tsx";
import { useChartSelection } from "./internal/chartState.ts";
import { chartFont, drawInsideText, drawMarks, outlineMark, squircle } from "./internal/draw.ts";
import type { ChartDrawContext } from "./internal/draw.ts";
import { buildScene } from "./internal/sceneIndex.ts";
import type { ChartDirection, ChartScene } from "./internal/sceneIndex.ts";
import { createChartStore } from "./internal/store.ts";
import type { ChartStore } from "./internal/store.ts";
import { readChartTheme } from "./internal/theme.ts";
import type { ChartTheme } from "./internal/theme.ts";
import {
  chartTransform,
  clampInterval,
  isZoomed,
  padInterval,
  panInterval,
  zoomInterval,
} from "./internal/transform.ts";
import type { ChartTransform, ChartView } from "./internal/transform.ts";
import {
  linkIndex,
  linkPick,
  linkPicker,
  linkedMarks,
  useChartLinkStore,
  useLinkPicker,
} from "./link.tsx";
import type { ChartLinkState, ChartLinkStore, LinkPicker, LinkedThing } from "./link.tsx";
import { useSameScale } from "./sameScale.tsx";
import { warnChart } from "./scene.ts";
import type { ChartBox, ChartMark } from "./scene.ts";
import { MAX_TIME_ZOOM, useTimeModel, useTimeSync } from "./time.tsx";

import chartFocus from "../chartFocus.module.css";

export type { ChartInterval } from "../internal/scale.ts";
export type { ChartDirection } from "./internal/sceneIndex.ts";
export type { ChartTheme } from "./internal/theme.ts";
export type { ChartTransform, ChartView } from "./internal/transform.ts";

/** One axis: how it reads, the data it spans, and whether it zooms and draws labels. */
export interface ChartAxis {
  readonly spec?: ChartAxisSpec | undefined;
  /** The whole extent of the data on this axis, in data space. */
  readonly domain: ChartInterval;
  /**
   * What it measures, for a primitive that draws two charts of different things: a `SameScale`
   * compares it only with others that measure the same.
   */
  readonly measures?: string | undefined;
  /** Whether wheel, pinch, drag, and keys zoom and pan along it. */
  readonly zoom?: boolean | undefined;
  /**
   * Pixels kept for labels: below the plot for x, left of it for y. 0 draws none. A category
   * axis's columns' names take at least this much under the plot, or this much over it. On y,
   * `"inside"` draws the values inside the plot at its left instead, each over its gridline and
   * over the marks, ringed in the panel's color (the baseline's, at 0, is left out).
   */
  readonly labels?: number | "inside" | undefined;
  /** Gridlines at its ticks. */
  readonly grid?: boolean | undefined;
  /** How far in it zooms: down to the domain divided by this. */
  readonly maxZoom?: number | undefined;
}

/** What a layout gets: the plot's size, the rows on screen, and, for primitives that ask, the view. */
export interface ChartFrame {
  readonly width: number;
  readonly height: number;
  /**
   * The view when the layout was asked for. Only primitives with `detail` should read it: the rest
   * lay out the whole domain once, and zoom never calls them again.
   */
  readonly view: ChartView;
  /** The rows on screen, with some above and below, for a chart in `ChartRows`. */
  readonly rows: { readonly from: number; readonly to: number; readonly height: number } | null;
}

/** What a mark's menu, and Enter or double-click on it, can ask of the chart around it. */
export interface ChartMarkZoom {
  /**
   * Zooms to the mark, as double-click and Enter do when the primitive doesn't override them, or
   * to `extent` in data space, for a mark that stands for a range around it.
   */
  zoomTo(extent?: ChartBox): void;
}

/** What a host can ask of a chart from outside, as `ChartRows` does for a row's name. */
export interface ChartHandle {
  /**
   * Selects the mark with `id`, or nothing, as clicking it does: the primitive hears `onSelect`
   * and a `ChartLink` hears the pick. False, selecting nothing, when no mark laid out has that id.
   */
  select(id: string | null): boolean;
}

/** A tooltip's content: its heading and its lines. */
export interface ChartTip {
  readonly label: string;
  readonly items: ReadonlyArray<ChartTooltipItem>;
}

export interface ChartProps<D> {
  /** What the chart shows, as its accessible name. */
  label: string;
  /** Its range and extremes, read after the label without hovering: "p99 from 120 ms to 2.4 s". */
  summary?: string | undefined;
  height: number;
  /** A fixed width in pixels; it fills its parent's width when left out. */
  width?: number | undefined;
  x: ChartAxis;
  y: ChartAxis & {
    /** "up" puts larger values at the top, for values; "down" grows downward, for rows. */
    readonly direction?: "up" | "down" | undefined;
  };
  /**
   * Places the marks in data space. Keep its identity stable (`useCallback` with the data and
   * options it reads): a new function lays the chart out again.
   */
  layout: (frame: ChartFrame) => ReadonlyArray<ChartMark<D>>;
  /**
   * A level of detail for the view, for primitives whose marks change with zoom (frames merging
   * when tiny, labels showing when tiles grow): the chart lays out again only when it changes. It's
   * asked only when the view, the size, or `layout` changes, so it reads nothing else.
   */
  detail?: ((view: ChartView) => string | number) | undefined;
  /** A mark's words, for screen readers and its tooltip's heading. */
  describe: (datum: D) => string;
  /**
   * A mark's tooltip. `at` is the point under the pointer in data space, for a mark that reads
   * differently along it (a series' value at that moment); null when the keys focused the mark.
   */
  tooltip?: ((datum: D, at: ChartPointer | null) => ChartTip | null) | undefined;
  /** A mark's right-click menu; `chart.zoomTo` zooms to the mark, for its Zoom to this. */
  actions?: ((datum: D, chart: ChartMarkZoom) => ReadonlyArray<Action>) | undefined;
  /** The menu over the chart's empty space, also in its card's ⋯. */
  chartActions?: (() => ReadonlyArray<Action>) | undefined;
  /**
   * Ids the primitive lights itself, fading the rest, like the dots inside a brushed region. Keep
   * its identity while it's unchanged, so the marks aren't drawn again.
   */
  lit?: ReadonlySet<string> | null | undefined;
  /** Ids lit with a mark while it's hovered, or selected when nothing is: what a service calls, what a task waits on. */
  related?: ((datum: D) => Iterable<string>) | undefined;
  /**
   * What a mark is in terms other charts match, inside a `ChartLink`. The chart records which chart
   * picked it, so a primitive returns only the thing; a time column returns a `timeLink`.
   */
  link?: ((datum: D) => LinkedThing) | undefined;
  /** The selected mark's id, when the primitive keeps it; the chart keeps its own otherwise. */
  selected?: string | null | undefined;
  /** The mark selected to start with, when the chart keeps its own selection. */
  initialSelected?: string | null | undefined;
  onSelect?: ((datum: D | null) => void) | undefined;
  /**
   * Whether selecting a mark fades the rest; true by default. A chart where clicking zooms into a
   * mark, like a flame graph, turns it off so what's inside the mark stays readable.
   */
  selectionFades?: boolean | undefined;
  /** -1 takes the chart out of the tab order, for a group of charts that's one tab stop (`Meters`). */
  tabIndex?: 0 | -1 | undefined;
  /**
   * Told when the pointer moves onto a mark or off every mark, for a primitive that marks more than
   * the mark: a crosshair through a cell's row and column, a row's name beside its marks.
   */
  onHover?: ((datum: D | null, id: string | null) => void) | undefined;
  /**
   * Double-click or Enter on a mark; zooms to it by default. Enter selects the mark first, so a
   * primitive with a selection of its own can set it again here; `chart.zoomTo` zooms anywhere.
   */
  onActivate?: ((datum: D, chart: ChartMarkZoom) => void) | undefined;
  /**
   * The mark the arrow keys move to from `datum`, for an order of the primitive's own. Null, or a
   * mark that isn't laid out and can't be revealed, moves to the nearest mark that way instead.
   */
  navigate?: ((datum: D, direction: ChartDirection) => string | null) | undefined;
  /**
   * Shift and an arrow key: told the mark the keys moved from and the one they moved to, for a
   * primitive that selects a range as they move. Returns the words read to screen readers.
   */
  onExtend?: ((from: D, to: D) => string | undefined) | undefined;
  /**
   * Asked to bring a mark that isn't laid out into view, as `ChartRows` scrolls to a row; returns
   * whether it can, so the keys move on to the nearest mark when it can't.
   */
  reveal?: ((id: string) => boolean) | undefined;
  /** Told when the keys focus a mark, with its box in data space, so a scrolling host keeps it in view. */
  onFocusMark?: ((id: string, extent: ChartBox | null) => void) | undefined;
  /**
   * Dragging brushes a range and zooms to it, pans, or draws a region for `onRegion`. Brushes on a
   * zooming x axis, pans when both axes zoom.
   */
  drag?: "brush" | "pan" | "region" | undefined;
  /**
   * With `drag: "region"`, told the box dragged out in data space, or null on Esc or a click on
   * empty space. Returns the words read to screen readers ("120 requests selected").
   */
  onRegion?: ((region: ChartBox | null) => string | undefined) | undefined;
  /**
   * The view on each axis the primitive keeps: the y `ChartRows` scrolls, a map fitted to its box, a
   * treemap zoomed to the folder its breadcrumbs name. The chart keeps its own on an axis left out.
   */
  view?:
    | { readonly x?: ChartInterval | undefined; readonly y?: ChartInterval | undefined }
    | undefined;
  /** Told the view the wheel, a drag, the keys, or Show all ask for on an axis the primitive keeps, clamped to its domain. */
  onViewChange?: ((view: ChartView) => void) | undefined;
  /** For `ChartRows`: the rows on screen. */
  rows?: ChartFrame["rows"] | undefined;
  /**
   * Bands of y, as [from, to] from the top down, that vertical gridlines stop for, where text sits
   * over the plot. Keep its identity stable.
   */
  gridGaps?: ReadonlyArray<ChartInterval> | undefined;
  /**
   * Drawn on the overlay after hover and selection, in plot pixels. `cursor` is the moment under
   * the pointer in the `TimeSync` (or the chart's own time), or the place in the `AxisSync`, redrawn
   * as it moves without rendering the chart again, for dots on each line at that moment.
   */
  overlay?:
    | ((
        ctx: CanvasRenderingContext2D,
        transform: ChartTransform,
        theme: ChartTheme,
        cursor: number | null,
      ) => void)
    | undefined;
  /** DOM over the plot, for text people copy; positioned in plot pixels. */
  children?: ((transform: ChartTransform) => ReactNode) | undefined;
  /**
   * Told the plot's transform whenever the view or the size changes it, for DOM outside the plot
   * that follows it, as `ChartRows`' sticky header does.
   */
  onTransform?: ((transform: ChartTransform) => void) | undefined;
  style?: CSSProperties | undefined;
  ref?: Ref<ChartHandle> | undefined;
}

/** A point in data space: where the pointer is, for a tooltip that reads along a mark. */
export interface ChartPointer {
  readonly x: number;
  readonly y: number;
}

/** An axis on the scale of the `SameScale` around the chart, if there's one. */
function useScaledAxis<A extends ChartAxis>(axis: "x" | "y", given: A): A {
  const { spec, measures = axis } = given;
  const isAmount =
    spec !== undefined &&
    spec.type !== "category" &&
    (spec.type !== "time" || spec.clock === "elapsed");
  const domain = useSameScale(isAmount ? measures : null, given.domain);
  return { ...given, domain };
}

/** Whether two lists hold the same values in the same order, by identity. */
function sameInputs(a: ReadonlyArray<unknown>, b: ReadonlyArray<unknown>): boolean {
  return a.length === b.length && a.every((value, index) => Object.is(value, b[index]));
}

/** The direction an arrow key moves focus, or undefined for any other key. */
function arrowDirection(key: string): ChartDirection | undefined {
  switch (key) {
    case "ArrowLeft":
      return "left";
    case "ArrowRight":
      return "right";
    case "ArrowUp":
      return "up";
    case "ArrowDown":
      return "down";
    default:
      return undefined;
  }
}

/**
 * The host every canvas primitive draws through. It lays the primitive's marks out once in data
 * space and indexes them; draws them at the screen's pixel density on one canvas, again only when
 * the marks, the view, what's lit, the size, or the theme change; draws hover, focus, the cursor,
 * and the brush on a second, so pointing never redraws the marks and the cursor moving in a
 * `TimeSync` renders no chart; zooms and pans as a transform; finds the mark under the pointer;
 * moves focus between marks with the arrow keys and reads each to screen readers; and shows a
 * mark's tooltip, menu, and links.
 */
export function Chart<D>(props: ChartProps<D>): ReactElement {
  const { height } = props;
  const xAxis = useScaledAxis("x", props.x);
  const yAxis = useScaledAxis("y", props.y);
  const clock = useTimeClock();
  const ratio = usePixelRatio();
  const themeVersion = useThemeVersion();
  const [box, measured] = useElementWidth<HTMLDivElement>();
  const width = props.width ?? measured;
  const sceneCanvas = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvas = useRef<HTMLCanvasElement | null>(null);
  const [glyphs, setGlyphs] = useState<HTMLSpanElement | null>(null);
  const summaryId = useId();
  const linkStore = useChartLinkStore();
  const picker = useLinkPicker();

  // The view: a time x axis shares the TimeSync around it, or keeps its own.
  const shared = useTimeSync();
  const isTime = xAxis.spec?.type === "time";
  const [domainFrom, domainTo] = xAxis.domain;
  const ownTime = useTimeModel(
    useMemo(() => ({ from: domainFrom, to: domainTo }), [domainFrom, domainTo]),
    xAxis.spec?.type === "time" ? (xAxis.spec.clock ?? "wall") : "wall",
  );
  // Any other x axis shares the AxisSync around it the same way, if there's one.
  const axisShared = useAxisSyncModel();
  const time = isTime ? (shared ?? ownTime) : axisShared;
  // An axis shows its whole domain, following it as the data changes, until it's zoomed; a zoom
  // stays inside the domain. A primitive can keep the view on either axis itself.
  const xMax = xAxis.maxZoom ?? (isTime ? MAX_TIME_ZOOM : 1000);
  const yMax = yAxis.maxZoom ?? 1000;
  const [ownX, setOwnX] = useState<ChartInterval | null>(null);
  const [ownY, setOwnY] = useState<ChartInterval | null>(null);
  const timeView = time?.view;
  const ownViewX: ChartInterval = useMemo(
    () =>
      timeView
        ? [timeView.from, timeView.to]
        : ownX
          ? clampInterval(ownX, [domainFrom, domainTo], xMax)
          : [domainFrom, domainTo],
    [timeView, ownX, domainFrom, domainTo, xMax],
  );
  const viewX = timeView ? ownViewX : (props.view?.x ?? ownViewX);
  const [yFrom, yTo] = yAxis.domain;
  const ownViewY: ChartInterval = useMemo(
    () => (ownY ? clampInterval(ownY, [yFrom, yTo], yMax) : [yFrom, yTo]),
    [ownY, yFrom, yTo, yMax],
  );
  const viewY = props.view?.y ?? ownViewY;
  // A primitive's view is often a new array each render; the view changes only with its values.
  const [vx0, vx1] = viewX;
  const [vy0, vy1] = viewY;
  const view: ChartView = useMemo(() => ({ x: [vx0, vx1], y: [vy0, vy1] }), [vx0, vx1, vy0, vy1]);
  const keptX = props.view?.x !== undefined;
  const keptY = props.view?.y !== undefined;
  const { onViewChange } = props;
  const setView = useCallback(
    (next: { x?: ChartInterval | undefined; y?: ChartInterval | undefined }) => {
      let kept: { x?: ChartInterval; y?: ChartInterval } | null = null;
      if (next.x && xAxis.zoom) {
        const clamped = clampInterval(next.x, xAxis.domain, xMax);
        if (time) {
          time.setView({ from: clamped[0], to: clamped[1] });
        } else if (keptX) {
          kept = { x: clamped };
        } else {
          setOwnX(isZoomed(clamped, xAxis.domain) ? clamped : null);
        }
      }
      if (next.y && yAxis.zoom) {
        const clamped = clampInterval(next.y, yAxis.domain, yMax);
        if (keptY) {
          kept = { ...kept, y: clamped };
        } else {
          setOwnY(isZoomed(clamped, yAxis.domain) ? clamped : null);
        }
      }
      if (kept && onViewChange) {
        onViewChange({ x: kept.x ?? view.x, y: kept.y ?? view.y });
      }
    },
    [
      xAxis.zoom,
      xAxis.domain,
      xMax,
      time,
      yAxis.zoom,
      yAxis.domain,
      yMax,
      keptX,
      keptY,
      onViewChange,
      view,
    ],
  );

  // The plot sits inside the axes' labels. Columns' names sit outside the box, over or under it.
  const xNames = xAxis.spec?.type === "category" ? xAxis.spec : null;
  const yNames = yAxis.spec?.type === "category" ? yAxis.spec : null;
  const left = typeof yAxis.labels === "number" ? yAxis.labels : 0;
  const bottom = xNames || typeof xAxis.labels !== "number" ? 0 : xAxis.labels;
  const plotWidth = Math.max(0, width - left);
  const plotHeight = Math.max(0, height - bottom);
  const upward = (yAxis.direction ?? "up") === "up";
  const transform = useMemo(
    () => chartTransform(view, plotWidth, plotHeight, upward),
    [view, plotWidth, plotHeight, upward],
  );

  const { onTransform } = props;
  useLayoutEffect(() => onTransform?.(transform), [onTransform, transform]);

  // Layout runs when the data, the size, the rows on screen, or the level of detail change.
  // The view a layout sees changes only with the level of detail, kept from the render it changed in.
  // `detail` is asked again only when the view, the size, or the layout changes, never for hover
  // or focus: a treemap's walks every tile.
  const { layout, rows, detail: detailFor } = props;
  const detail = useMemo(
    () => detailFor?.(view),
    // A new `detail` each render reads the same view the same way; a new layout or size asks again.
    [view, layout, plotWidth, plotHeight],
  );
  const [layoutView, setLayoutView] = useState({ detail, view });
  if (layoutView.detail !== detail) {
    setLayoutView({ detail, view });
  }
  const scene: ChartScene<D> = useMemo(
    () =>
      buildScene(
        plotWidth > 0
          ? layout({
              width: plotWidth,
              height: plotHeight,
              view: layoutView.view,
              rows: rows ?? null,
            })
          : [],
      ),
    // `rows` stands for its window.
    [layout, plotWidth, plotHeight, layoutView, rows?.from, rows?.to, rows?.height],
  );

  // Hover, focus, and selection, kept by id so they survive a new layout. Where the pointer is
  // inside the hovered mark is a store only the tooltip reads, so moving along a mark renders
  // nothing else.
  const [hovered, setHovered] = useState<string | null>(null);
  const [pointer] = useState(() => createChartStore<{ px: number; py: number } | null>(null));
  // The menu covers the tooltip until the pointer comes back, presses, or a key is pressed.
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusedId, setFocused] = useState<string | null>(null);
  // Focus lets go of a mark a new layout dropped, unless the host can bring it back.
  const focused = focusedId && (scene.has(focusedId) || props.reveal) ? focusedId : null;
  const [selected, setOwnSelected] = useChartSelection(props.selected, props.initialSelected);
  const [said, setSaid] = useState("");
  // The region being dragged out, in plot pixels, for `drag: "region"`.
  const [regionDraft, setRegionDraft] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);
  const datumOf = (id: string | null | undefined): D | null => {
    if (!id) {
      return null;
    }
    return scene.datumOf(id);
  };

  // What another chart in the `ChartLink` hovers or selects lights the marks matching it, found
  // through an index built once per layout. The chart renders only when that set changes.
  const linkedReader = useMemo(
    () => linkLighting(scene, props.link, picker.picker),
    // `props.link` reads the datum alone; a new function each render needn't index again.
    [scene, picker.picker],
  );
  const linked = useSyncExternalStore(
    linkStore.subscribe,
    () => linkedReader(linkStore.get()),
    () => null,
  );

  // What's lit: the selection here, or what another chart hovers or selects. Hovering relights
  // only a chart with related marks, so moving the pointer doesn't redraw every other chart.
  const relatedHover = props.related ? (hovered ?? undefined) : undefined;
  const lit = useMemo(() => {
    const ids = new Set<string>();
    if (selected && props.selectionFades !== false) {
      ids.add(selected);
    }
    const focus = relatedHover ?? selected;
    const focusDatum = props.related ? datumOf(focus) : null;
    if (focus && focusDatum !== null && props.related) {
      ids.add(focus);
      for (const id of props.related(focusDatum)) {
        ids.add(id);
      }
    }
    for (const id of linked ?? []) {
      ids.add(id);
    }
    for (const id of props.lit ?? []) {
      ids.add(id);
    }
    return ids.size > 0 ? ids : null;
    // `props.related` reads the datum alone; a new function each render shouldn't relight.
  }, [scene, selected, props.selectionFades, relatedHover, linked, props.lit]);

  // A category's name lights for the hovered mark and the selected one together, so the
  // selection stays visible while the pointer moves, and for the marks another chart lights.
  const namesLit = useMemo(() => {
    const ids = [...(linked ?? [])];
    if (hovered) {
      ids.push(hovered);
    }
    if (selected) {
      ids.push(selected);
    }
    return {
      x: xNames ? categoriesLit(xNames, ids) : undefined,
      y: yNames ? categoriesLit(yNames, ids) : undefined,
    };
  }, [hovered, selected, linked, xNames, yNames]);

  // Icons drawn on the canvas, rendered hidden so their SVG can be read.
  const icons = useMemo(() => {
    const found = new Map<number, Icon>();
    for (const mark of scene.marks) {
      if ((mark.kind === "point" || mark.kind === "card") && mark.icon) {
        found.set(iconId(mark.icon), mark.icon);
      }
    }
    return [...found];
  }, [scene]);
  const [pictureVersion, setPictureVersion] = useState(0);
  const pictures = useMemo(
    () => chartPictures(glyphs, () => setPictureVersion((current) => current + 1)),
    // A new set of icons needs the glyphs they render; each is read from `glyphs` when first drawn.
    [icons, glyphs],
  );

  const theme = useRef<{ version: number; theme: ChartTheme } | null>(null);
  const themeNow = (): ChartTheme | null => {
    const host = box.current;
    if (!host) {
      return null;
    }
    if (!theme.current || theme.current.version !== themeVersion) {
      theme.current = { version: themeVersion, theme: readChartTheme(host) };
    }
    return theme.current.theme;
  };

  // The marks, axes, and gridlines, drawn again only when what they show changes: never for
  // hover, focus, or the cursor, which the overlay draws.
  const painted = useRef<ReadonlyArray<unknown>>([]);
  useLayoutEffect(() => {
    const canvas = sceneCanvas.current;
    const resolved = themeNow();
    if (!canvas || !resolved || width <= 0) {
      return;
    }
    const xTicks = xAxis.spec
      ? axisTicks(xAxis.spec, view.x, plotWidth, resolved.tickGap, clock)
      : [];
    const yTicks = yAxis.spec
      ? axisTicks(yAxis.spec, [Math.min(...view.y), Math.max(...view.y)], plotHeight, 32, clock)
      : [];
    // Ticks stand for the axes' specs and the clock, which primitives often build inline.
    const inputs = [
      scene,
      transform,
      lit,
      resolved,
      width,
      height,
      ratio,
      left,
      bottom,
      pictures,
      pictureVersion,
      xAxis.grid,
      yAxis.grid,
      props.gridGaps,
      yAxis.labels,
      xTicks.map((tick) => `${tick.at}:${tick.label}`).join("|"),
      yTicks.map((tick) => `${tick.at}:${tick.label}`).join("|"),
    ];
    if (sameInputs(painted.current, inputs)) {
      return;
    }
    painted.current = inputs;
    const ctx = prepareCanvas(canvas, width, height, ratio);
    if (!ctx) {
      return;
    }
    ctx.font = chartFont(resolved);
    ctx.textBaseline = "middle";
    ctx.save();
    ctx.translate(left, 0);
    ctx.strokeStyle = resolved.paint("grid");
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (xAxis.grid) {
      for (const tick of xTicks) {
        const at = Math.round(transform.x(tick.at)) + 0.5;
        ctx.moveTo(at, 0);
        for (const [from, to] of props.gridGaps ?? []) {
          ctx.lineTo(at, transform.y(from));
          ctx.moveTo(at, transform.y(to));
        }
        ctx.lineTo(at, plotHeight);
      }
    }
    if (yAxis.grid) {
      for (const tick of yTicks) {
        const at = Math.round(transform.y(tick.at)) + 0.5;
        ctx.moveTo(0, at);
        ctx.lineTo(plotWidth, at);
      }
    }
    ctx.stroke();
    ctx.fillStyle = resolved.paint("axis");
    if (bottom > 0) {
      ctx.textAlign = "center";
      for (const tick of xTicks) {
        const at = transform.x(tick.at);
        const half = ctx.measureText(tick.label).width / 2;
        ctx.fillText(
          tick.label,
          Math.min(plotWidth - half, Math.max(half, at)),
          plotHeight + bottom / 2,
        );
      }
    }
    if (left > 0) {
      ctx.textAlign = "right";
      for (const tick of yTicks) {
        ctx.fillText(tick.label, -6, Math.min(plotHeight - 6, Math.max(6, transform.y(tick.at))));
      }
    }
    ctx.beginPath();
    ctx.rect(0, 0, plotWidth, plotHeight);
    ctx.clip();
    const [x0, x1] = view.x;
    const y0 = Math.min(...view.y);
    const y1 = Math.max(...view.y);
    const drawContext: ChartDrawContext = { transform, theme: resolved, lit, pictures };
    drawMarks(ctx, scene.marks, scene.inBox(x0, y0, x1, y1), drawContext);
    if (yAxis.labels === "inside") {
      ctx.font = chartFont(resolved);
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      for (const tick of yTicks) {
        if (tick.at !== 0) {
          drawInsideText(ctx, resolved, tick.label, 2, transform.y(tick.at) - 4, "axis", "panel");
        }
      }
    }
    ctx.restore();
  });

  // Hover, focus, selection, the shared cursor, and the brush. The cursor redraws it by itself.
  const paintOverlay = useRef(() => {});
  const drawOverlay = () => {
    const canvas = overlayCanvas.current;
    const resolved = themeNow();
    if (!canvas || !resolved || width <= 0) {
      return;
    }
    const ctx = prepareCanvas(canvas, width, height, ratio);
    if (!ctx) {
      return;
    }
    ctx.save();
    ctx.translate(left, 0);
    ctx.beginPath();
    ctx.rect(0, 0, plotWidth, plotHeight);
    ctx.clip();
    const drawContext: ChartDrawContext = { transform, theme: resolved, lit, pictures };
    const band = (range: { from: number; to: number }, paint: "selection" | "brush") => {
      const a = transform.x(range.from);
      const b = transform.x(range.to);
      ctx.fillStyle = resolved.paint(paint);
      ctx.fillRect(Math.min(a, b), 0, Math.abs(b - a), plotHeight);
    };
    if (time?.selection) {
      band(time.selection, "selection");
    }
    if (time?.brush) {
      band(time.brush, "brush");
    }
    if (regionDraft) {
      const x = Math.min(regionDraft.x0, regionDraft.x1);
      const y = Math.min(regionDraft.y0, regionDraft.y1);
      ctx.beginPath();
      squircle(
        ctx,
        x,
        y,
        Math.abs(regionDraft.x1 - regionDraft.x0),
        Math.abs(regionDraft.y1 - regionDraft.y0),
        3,
      );
      ctx.fillStyle = resolved.paint("brush");
      ctx.fill();
      ctx.strokeStyle = resolved.paint("focus");
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const outline = (
      id: string | null | undefined,
      paint: "focus" | "cursor-line",
      lineWidth: number,
    ) => {
      const mark = id ? scene.markOf(id) : null;
      if (id && mark) {
        outlineMark(ctx, mark, drawContext, paint, lineWidth, id);
      }
    };
    outline(hovered, "cursor-line", 1);
    outline(selected, "focus", 2);
    if (focused && focused !== selected) {
      outline(focused, "focus", 1.5);
    }
    const cursor = time?.cursor.get() ?? null;
    if (cursor !== null) {
      const at = Math.round(transform.x(cursor)) + 0.5;
      ctx.strokeStyle = resolved.paint("cursor-line");
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(at, 0);
      ctx.lineTo(at, plotHeight);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    props.overlay?.(ctx, transform, resolved, cursor);
    ctx.restore();
  };
  useLayoutEffect(() => {
    paintOverlay.current = drawOverlay;
    drawOverlay();
  });
  const cursorStore = time?.cursor;
  useEffect(() => cursorStore?.subscribe(() => paintOverlay.current()), [cursorStore]);

  // The pointer: hover, the shared cursor, brushing, panning, and the wheel.
  const drag = useRef<{ px: number; py: number; view: ChartView; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const dragMode = props.drag ?? (xAxis.zoom && yAxis.zoom ? "pan" : "brush");
  const pointIn = (event: { clientX: number; clientY: number }) => {
    const rect = box.current?.getBoundingClientRect();
    return rect
      ? { px: event.clientX - rect.left - left, py: event.clientY - rect.top }
      : { px: 0, py: 0 };
  };
  const latest = useRef({ view, transform, setView, xAxis, yAxis });
  useLayoutEffect(() => {
    latest.current = { view, transform, setView, xAxis, yAxis };
  });
  useEffect(() => {
    const element = box.current;
    if (!element) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      const current = latest.current;
      const rect = element.getBoundingClientRect();
      const px = event.clientX - rect.left - left;
      const py = event.clientY - rect.top;
      if ((event.ctrlKey || event.metaKey) && (current.xAxis.zoom || current.yAxis.zoom)) {
        event.preventDefault();
        const factor = Math.exp(event.deltaY * 0.01);
        current.setView({
          x: zoomInterval(current.view.x, current.transform.invertX(px), factor),
          y: zoomInterval(current.view.y, current.transform.invertY(py), factor),
        });
      } else if (current.xAxis.zoom && Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        event.preventDefault();
        current.setView({ x: panInterval(current.view.x, event.deltaX / current.transform.kx) });
      }
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [box, left]);

  const hoverAt = (px: number, py: number, id: string | null) => {
    if (id !== hovered) {
      const datum = datumOf(id);
      hoverLink(linkStore, picker, datum !== null && props.link ? props.link(datum) : null);
      props.onHover?.(datum, id);
      setHovered(id);
    }
    pointer.set(id ? { px, py } : null);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const { px, py } = pointIn(event);
    const id = px >= 0 && px <= plotWidth ? scene.hitId(px, py, transform) : null;
    if (time && px >= 0) {
      // On a crosshair's step, the cursor sits where its values are read.
      const mark = id === null ? null : scene.markOf(id);
      time.cursor.set(
        id !== null && mark?.kind === "indexed" && mark.place
          ? mark.place(id)
          : transform.invertX(px),
      );
    }
    const started = drag.current;
    if (started) {
      if (Math.hypot(px - started.px, py - started.py) > 4) {
        started.moved = true;
      }
      if (started.moved && dragMode === "region") {
        setRegionDraft({ x0: started.px, y0: started.py, x1: px, y1: py });
        return;
      }
      if (started.moved && dragMode === "pan") {
        const t = chartTransform(started.view, plotWidth, plotHeight, upward);
        setView({
          x: panInterval(started.view.x, -(px - started.px) / t.kx),
          y: panInterval(started.view.y, -(py - started.py) / t.ky),
        });
        return;
      }
      if (started.moved && time) {
        const a = transform.invertX(started.px);
        const b = transform.invertX(px);
        time.setBrush({ from: Math.min(a, b), to: Math.max(a, b) });
        return;
      }
    }
    hoverAt(px, py, id);
  };

  const onPointerLeave = () => {
    time?.cursor.set(null);
    if (hovered) {
      hoverLink(linkStore, picker, null);
      props.onHover?.(null, null);
    }
    setHovered(null);
    pointer.set(null);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    setMenuOpen(false);
    if (event.button !== 0 || !(xAxis.zoom || yAxis.zoom || dragMode === "region")) {
      return;
    }
    drag.current = { ...pointIn(event), view, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const started = drag.current;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (!started?.moved) {
      return;
    }
    suppressClick.current = true;
    if (dragMode === "region") {
      const { px, py } = pointIn(event);
      const xa = transform.invertX(Math.max(0, Math.min(started.px, px)));
      const xb = transform.invertX(Math.min(plotWidth, Math.max(started.px, px)));
      const ya = transform.invertY(Math.max(0, Math.min(plotHeight, started.py)));
      const yb = transform.invertY(Math.max(0, Math.min(plotHeight, py)));
      setRegionDraft(null);
      region({
        x: Math.min(xa, xb),
        y: Math.min(ya, yb),
        w: Math.abs(xb - xa),
        h: Math.abs(yb - ya),
      });
    } else if (dragMode === "brush") {
      const { px } = pointIn(event);
      const a = transform.invertX(started.px);
      const b = transform.invertX(px);
      time?.setBrush(null);
      setView({ x: [Math.min(a, b), Math.max(a, b)] });
    }
  };

  const region = (box: ChartBox | null) => {
    const words = props.onRegion?.(box);
    if (words) {
      setSaid(words);
    }
  };

  const select = (id: string | null) => {
    const datum = datumOf(id);
    if (props.selected === undefined) {
      setOwnSelected(id);
    }
    props.onSelect?.(datum);
    linkStore.set({
      ...linkStore.get(),
      selected: linkPick(datum !== null && props.link ? props.link(datum) : null, picker),
    });
    if (datum !== null) {
      setSaid(`Selected ${props.describe(datum)}`);
    }
  };

  useImperativeHandle(props.ref, () => ({
    select(id) {
      if (id !== null && datumOf(id) === null) {
        return false;
      }
      select(id);
      return true;
    },
  }));

  const zoomToMark = (id: string, box?: ChartBox) => {
    const extent = box ?? scene.boxOf(id);
    if (extent) {
      // setView leaves an axis that doesn't zoom alone, and so does a mark with no size along
      // one (a dot, a deploy's line), which has nothing to zoom to.
      setView({
        x: extent.w > 0 ? padInterval([extent.x, extent.x + extent.w]) : undefined,
        y: extent.h > 0 ? padInterval([extent.y, extent.y + extent.h]) : undefined,
      });
    }
  };

  const activate = (id: string) => {
    const datum = datumOf(id);
    if (datum === null) {
      return;
    }
    if (props.onActivate) {
      props.onActivate(datum, { zoomTo: (extent) => zoomToMark(id, extent) });
    } else {
      zoomToMark(id);
    }
  };

  const onClick = (event: { clientX: number; clientY: number }) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    const { px, py } = pointIn(event);
    const id = scene.hitId(px, py, transform);
    if (id === null && props.onRegion) {
      region(null);
    }
    select(id === selected ? null : id);
  };

  const onDoubleClick = (event: { clientX: number; clientY: number }) => {
    const { px, py } = pointIn(event);
    const id = scene.hitId(px, py, transform);
    if (id) {
      activate(id);
    } else {
      setView({ x: xAxis.domain, y: yAxis.domain });
    }
  };

  const focus = (id: string | null) => {
    setFocused(id);
    if (id && props.onFocusMark) {
      props.onFocusMark(id, scene.boxOf(id));
    }
    const datum = datumOf(id);
    if (datum !== null) {
      setSaid(props.describe(datum));
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    setMenuOpen(false);
    const direction = arrowDirection(event.key);
    const center: [number, number] = [(view.x[0] + view.x[1]) / 2, (view.y[0] + view.y[1]) / 2];
    let handled = true;
    if (direction) {
      // The keys move on from the focused mark, or from the one clicked when none is focused.
      const start = focused ?? selected;
      const from = start && scene.has(start) ? start : null;
      const fromDatum = datumOf(from);
      // The primitive's own order first; where it has nothing, or names a mark that isn't laid
      // out and can't be revealed, the nearest mark that way, so the keys never strand focus.
      let next =
        from === null
          ? scene.firstId()
          : props.navigate && fromDatum !== null
            ? props.navigate(fromDatum, direction)
            : null;
      if (next !== null && !scene.has(next)) {
        if (props.reveal?.(next) !== true) {
          warnChart(
            `navigate went to ${JSON.stringify(next)}, which is not laid out; return a mark the chart draws, or give it a reveal.`,
          );
          next = null;
        }
      }
      if (next === null && from !== null) {
        next = scene.stepId(from, direction, transform);
      }
      if (next) {
        focus(next);
        const toDatum = datumOf(next);
        if (event.shiftKey && props.onExtend && fromDatum !== null && toDatum !== null) {
          const words = props.onExtend(fromDatum, toDatum);
          if (words) {
            setSaid(words);
          }
        }
      }
    } else if (event.key === "Enter" && focused) {
      select(focused);
      activate(focused);
    } else if (event.key === " " && focused) {
      select(focused === selected ? null : focused);
    } else if (event.key === "Escape") {
      if (selected) {
        select(null);
      } else {
        focus(null);
      }
      time?.setSelection(null);
      if (props.onRegion) {
        region(null);
      }
    } else if ((event.key === "+" || event.key === "=") && (xAxis.zoom || yAxis.zoom)) {
      setView({ x: zoomInterval(view.x, center[0], 0.6), y: zoomInterval(view.y, center[1], 0.6) });
    } else if ((event.key === "-" || event.key === "_") && (xAxis.zoom || yAxis.zoom)) {
      setView({
        x: zoomInterval(view.x, center[0], 1 / 0.6),
        y: zoomInterval(view.y, center[1], 1 / 0.6),
      });
    } else if (event.key === "0" && (xAxis.zoom || yAxis.zoom)) {
      setView({ x: xAxis.domain, y: yAxis.domain });
    } else {
      handled = false;
    }
    if (handled) {
      event.preventDefault();
    }
  };

  // The menu reads the mark under the pointer when it opens, or the focused one from the keys.
  const menuTarget = useRef<string | null>(null);
  const onContextMenuCapture = (event: { clientX: number; clientY: number }) => {
    setMenuOpen(true);
    const { px, py } = pointIn(event);
    menuTarget.current = scene.hitId(px, py, transform) ?? focused;
  };
  const menuActions = (): ReadonlyArray<Action> => {
    const datum = datumOf(menuTarget.current);
    const target = menuTarget.current;
    const own =
      datum !== null && target && props.actions
        ? props.actions(datum, { zoomTo: (extent) => zoomToMark(target, extent) })
        : [];
    const chart = props.chartActions?.() ?? [];
    const zoomed =
      (xAxis.zoom && isZoomed(view.x, xAxis.domain)) ||
      (yAxis.zoom && (!keptY || onViewChange) && isZoomed(view.y, yAxis.domain));
    return [
      ...own,
      ...chart,
      ...(zoomed ? [resetZoomAction(() => setView({ x: xAxis.domain, y: yAxis.domain }))] : []),
    ];
  };

  const layer: CSSProperties = {
    position: "absolute",
    top: 0,
    left: 0,
    width,
    height,
    pointerEvents: "none",
  };
  const chart = (
    <ContextMenu actions={menuActions} label={props.label}>
      <div
        ref={box}
        className={chartFocus.ring}
        role="group"
        aria-roledescription="chart"
        aria-label={props.label}
        aria-describedby={props.summary ? summaryId : undefined}
        tabIndex={props.tabIndex ?? 0}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        onKeyDown={onKeyDown}
        onBlur={() => setFocused(null)}
        onContextMenuCapture={onContextMenuCapture}
        onPointerEnter={() => setMenuOpen(false)}
        style={{
          position: "relative",
          height,
          touchAction: xAxis.zoom || yAxis.zoom ? "pan-y" : "auto",
          userSelect: "none",
          borderRadius: "var(--mantine-radius-xs)",
          cursor: regionDraft
            ? "crosshair"
            : hovered
              ? "pointer"
              : dragMode === "pan" && (xAxis.zoom || yAxis.zoom)
                ? "grab"
                : "default",
          ...props.style,
        }}
      >
        <canvas ref={sceneCanvas} aria-hidden style={layer} />
        <canvas ref={overlayCanvas} aria-hidden style={layer} />
        {yNames ? (
          <ChartCategoryNames
            axis="y"
            spec={yNames}
            transform={transform}
            size={left}
            lit={namesLit.y}
          />
        ) : null}
        {props.children ? (
          <div
            style={{
              position: "absolute",
              top: 0,
              left,
              width: plotWidth,
              height: plotHeight,
              overflow: "hidden",
            }}
          >
            {props.children(transform)}
          </div>
        ) : null}
        {props.tooltip && !menuOpen ? (
          <ChartTipLayer
            pointer={pointer}
            target={hovered ?? focused}
            pointed={hovered !== null}
            scene={scene}
            transform={transform}
            tooltip={props.tooltip}
            host={box}
            left={left}
          />
        ) : null}
        {props.summary ? <VisuallyHidden id={summaryId}>{props.summary}</VisuallyHidden> : null}
        <VisuallyHidden aria-live="polite">{said}</VisuallyHidden>
        <span ref={setGlyphs} hidden>
          {icons.map(([id, GlyphIcon]) => (
            <GlyphIcon key={id} data-chart-glyph={id} size={24} weight="bold" />
          ))}
        </span>
      </div>
    </ContextMenu>
  );
  if (!xNames) {
    return chart;
  }
  const names = (
    <ChartCategoryNames
      axis="x"
      spec={xNames}
      transform={transform}
      size={typeof xAxis.labels === "number" ? xAxis.labels : 0}
      lit={namesLit.x}
      style={{ marginInlineStart: left }}
    />
  );
  return (
    <div>
      {xNames.side === "top" ? names : null}
      {chart}
      {xNames.side === "top" ? null : names}
    </div>
  );
}

/**
 * The tooltip, for the hovered mark beside the pointer or the focused one beside the mark. It reads
 * the pointer from a store, so it's the only part that renders again as the pointer moves.
 */
function ChartTipLayer<D>({
  pointer,
  target,
  pointed,
  scene,
  transform,
  tooltip,
  host,
  left,
}: {
  pointer: ChartStore<{ px: number; py: number } | null>;
  target: string | null;
  /** Whether the target is the hovered mark, placed at the pointer, rather than the focused one. */
  pointed: boolean;
  scene: ChartScene<D>;
  transform: ChartTransform;
  tooltip: (datum: D, at: ChartPointer | null) => ChartTip | null;
  /** The chart's box, which the tooltip is placed from. */
  host: RefObject<HTMLDivElement | null>;
  /** Where the plot starts in the box, past the y axis' labels. */
  left: number;
}): ReactElement | null {
  const at = useSyncExternalStore(pointer.subscribe, pointer.get, pointer.get);
  const datum = target ? scene.datumOf(target) : null;
  const place = pointed ? at : null;
  const tip =
    datum === null
      ? null
      : tooltip(
          datum,
          place ? { x: transform.invertX(place.px), y: transform.invertY(place.py) } : null,
        );
  if (!tip || !target) {
    return null;
  }
  let px: number;
  let py: number;
  if (place) {
    ({ px, py } = place);
  } else {
    const extent = scene.boxOf(target);
    px = extent ? transform.x(extent.x + extent.w) : transform.width / 2;
    py = extent
      ? (transform.y(extent.y) + transform.y(extent.y + extent.h)) / 2
      : transform.height / 2;
  }
  return (
    <ChartTooltip
      label={tip.label}
      items={tip.items}
      at={{ x: px + left, y: py }}
      relativeTo={host}
    />
  );
}

function hoverLink(store: ChartLinkStore, who: LinkPicker, thing: LinkedThing | null): void {
  store.set({ ...store.get(), hovered: linkPick(thing, who) });
}

/**
 * Reads which of a scene's marks light for what the linked charts hover and select, other than
 * this chart (`picker`). Marks are indexed by what they link to the first time something's linked,
 * so a hover costs as much as the marks it lights; the same set comes back while it's unchanged.
 */
function linkLighting<D>(
  scene: ChartScene<D>,
  link: ((datum: D) => LinkedThing) | undefined,
  picker: string,
): (state: ChartLinkState) => ReadonlySet<string> | null {
  let index: ReturnType<typeof linkIndex> | null = null;
  let last: { state: ChartLinkState; lit: ReadonlySet<string> | null } | null = null;
  return (state) => {
    if (last?.state === state) {
      return last.lit;
    }
    const others = [state.hovered, state.selected].filter(
      (thing): thing is LinkedThing => thing !== null && linkPicker(thing)?.picker !== picker,
    );
    let lit: Set<string> | null = null;
    if (others.length > 0 && link) {
      if (!index) {
        const things: Array<{ id: string; thing: LinkedThing }> = [];
        scene.eachPointable((id, datum) => things.push({ id, thing: link(datum) }));
        index = linkIndex(things);
      }
      lit = new Set();
      for (const other of others) {
        linkedMarks(index, other, lit);
      }
      if (lit.size === 0) {
        lit = null;
      }
    }
    const same =
      last !== null &&
      (lit === null
        ? last.lit === null
        : last.lit !== null &&
          last.lit.size === lit.size &&
          [...lit].every((id) => last?.lit?.has(id)));
    last = { state, lit: same && last ? last.lit : lit };
    return last.lit;
  };
}
