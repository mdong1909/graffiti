import { numberFormats } from "@graffiti/shared/format/format.js";
import type { Action } from "@graffiti/ui/actions";
import { Badge } from "@graffiti/ui/Badge";
import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { Mark } from "@graffiti/ui/Mark";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Anchor, Box, Card, Group, SegmentedControl, Stack, Text } from "@mantine/core";
import {
  ClockIcon,
  HourglassIcon,
  ListMagnifyingGlassIcon,
  PathIcon,
  RowsIcon,
  StackIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, Ref } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardHeading } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { colorByAction, copyAction, zoomToAction } from "../core/actions.ts";
import type { ChartColorByOption } from "../core/actions.ts";
import type { ChartTip } from "../core/Chart.tsx";
import { ChartRows } from "../core/ChartRows.tsx";
import type { ChartRowsHandle, ChartRowsLayout } from "../core/ChartRows.tsx";
import { formatElapsed } from "../core/format.ts";
import { useChartLink, useLinked } from "../core/link.tsx";
import type { LinkedThing } from "../core/link.tsx";
import { inkOn, logHeat, paintCss } from "../core/paint.ts";
import type { ChartPaint } from "../core/paint.ts";
import type { ChartTreeRow } from "../core/rows.ts";
import type { ChartMark } from "../core/scene.ts";
import { useScopedTime } from "../core/time.tsx";
import type { TimeRange } from "../core/time.tsx";
import { TimeAxis } from "../core/TimeAxis.tsx";
import { TimeScope } from "../core/TimeScope.tsx";
import { padInterval } from "../core/transform.ts";
import { useChartTree } from "../core/tree.ts";
import type { ChartTree } from "../core/tree.ts";
import { durationLabel } from "./durationLabel.ts";
import { criticalPath, selfTimes, traceChildren } from "./trace.ts";
import type { SpanColorBy, TraceService, TraceSpan } from "./trace.ts";

export type { SpanColorBy, TraceService, TraceSpan } from "./trace.ts";

const ROW = 24;
const BAR = 16;
const NAMES = 300;

const NO_SPANS: ReadonlyArray<TraceSpan> = [];
const spanId = (span: TraceSpan) => span.id;

const COLOR_BY: ReadonlyArray<ChartColorByOption<SpanColorBy>> = [
  { value: "service", label: "Service", icon: StackIcon },
  { value: "duration", label: "Duration", icon: HourglassIcon },
  { value: "self", label: "Self time", icon: ClockIcon },
];

export interface TraceWaterfallProps {
  spans: ReadonlyArray<TraceSpan>;
  /** How each service's spans look, by the key spans name in `service`. */
  services: Readonly<Record<string, TraceService>>;
  /** Copied from the menus. */
  traceId?: string | undefined;
  /** When the trace started on the wall clock, so linked charts line its spans up with theirs. */
  startedAt?: number | undefined;
  /** Draws the waterfall in a card; leave out `icon` or `color` for its own (a path, in grape). */
  card?: ChartCardHeading | undefined;
  /** What screen readers call it: the card's title, or else the root span's name. */
  label?: string | undefined;
  initialSelected?: string | null | undefined;
  /**
   * The selected span's id, when the page keeps it; the waterfall keeps its own otherwise. A span
   * the page selects scrolls into view, as one picked in a linked chart does.
   */
  selected?: string | null | undefined;
  onSelect?: ((span: TraceSpan | null) => void) | undefined;
  /** Spans whose children start hidden, for a trace too big to open whole. */
  initialCollapsed?: ReadonlyArray<string> | undefined;
  /** The selected span's detail beside the waterfall, or under it on a phone. On by default. */
  detail?: boolean | undefined;
  /** A span's own links and actions (its logs, its profile), in its menu and its detail. */
  actions?: ((span: TraceSpan) => ReadonlyArray<Action>) | undefined;
  /** More items for the chart's ⋯ menu. */
  chartActions?: (() => ReadonlyArray<Action>) | undefined;
  /** The tallest the whole waterfall grows, its axis and legend included, before its rows scroll. */
  maxHeight?: number | undefined;
  /**
   * Draws the spans alone, every one in full: no summary, total, or critical path, for a picture whose
   * words say them.
   */
  spansOnly?: boolean | undefined;
}

/**
 * A trace as a waterfall: a row per span under its parent on an elapsed time axis, with the
 * critical path on by default, colored by service, duration, or self time, errors always red,
 * and the selected span's detail beside it. Only the rows on screen are laid out, so a trace of
 * 12,000 spans scrolls and zooms like one of 30. Inside a `ChartLink` it shares hover and
 * selection with logs and profiles; inside a `TimeSync`, its view.
 */
export function TraceWaterfall(props: TraceWaterfallProps): ReactElement {
  const { spans, services } = props;
  const children = useMemo(() => traceChildren(spans), [spans]);
  const byId = useMemo(() => new Map(spans.map((each) => [each.id, each])), [spans]);
  const critical = useMemo(() => criticalPath(children), [children]);
  const selves = useMemo(() => selfTimes(spans, children), [spans, children]);
  const end = useMemo(() => spans.reduce((latest, span) => Math.max(latest, span.end), 0), [spans]);
  // Another trace opens with only what it asks to keep folded.
  const tree = useChartTree({
    roots: children.get(null) ?? NO_SPANS,
    children: useCallback((span: TraceSpan) => children.get(span.id) ?? NO_SPANS, [children]),
    id: spanId,
    initialCollapsed: () => new Set(props.initialCollapsed ?? []),
  });
  const [ownSelected, setOwnSelected] = useState<string | null>(props.initialSelected ?? null);
  const selected = props.selected === undefined ? ownSelected : props.selected;
  const [mode, setMode] = useState<"critical" | "all">("critical");
  const [colorBy, setColorBy] = useState<SpanColorBy>("service");
  const root = children.get(null)?.[0];
  const span = selected ? byId.get(selected) : undefined;
  const showDetail = (props.detail ?? true) && span !== undefined;
  // Read before the waterfall gives itself a link of its own: whether other charts are listening,
  // and what they picked. Standing alone, this link is never used.
  const linked = useLinked();
  const link = useChartLink();

  const pick = (id: string | null) => {
    setOwnSelected(id);
    props.onSelect?.(id === null ? null : (byId.get(id) ?? null));
  };

  // A span picked from outside, in a linked chart or by the page's `selected`, opens its parents
  // and scrolls its row into view. A pick here sets `ownSelected` too, so it doesn't move.
  const outside =
    (link.selected?.span !== selected ? link.selected?.span : undefined) ??
    (selected !== ownSelected ? selected : null);
  const [seenOutside, setSeenOutside] = useState<string | null>(null);
  const [reveal, setReveal] = useState<{ id: string } | null>(null);
  if (outside !== seenOutside) {
    setSeenOutside(outside);
    if (outside !== null && byId.has(outside)) {
      tree.reveal(outside);
      setReveal({ id: outside });
    }
  }
  const rowsHandle = useRef<ChartRowsHandle | null>(null);
  // Once per pick, so folding and expanding afterward don't scroll back to it.
  const revealed = useRef<{ id: string } | null>(null);
  useLayoutEffect(() => {
    if (reveal && revealed.current !== reveal) {
      revealed.current = reveal;
      rowsHandle.current?.scrollToRow(tree.rowOf(reveal.id));
    }
  });

  const menu = (): ReadonlyArray<Action> => [
    colorByAction(colorBy, COLOR_BY, setColorBy),
    ...tree.menu(),
    ...(props.chartActions?.() ?? []),
    ...(props.traceId ? [copyAction("trace ID", props.traceId)] : []),
  ];

  const named = props.card
    ? resolveChartCard({ card: props.card, label: props.label }, { icon: PathIcon, color: "grape" })
    : { card: null, label: props.label ?? root?.name ?? "Trace" };

  const detailCard = span ? (
    <SpanDetail
      span={span}
      service={services[span.service]}
      self={selves.get(span.id) ?? 0}
      critical={critical.has(span.id)}
      actions={props.actions?.(span) ?? []}
      linked={linked}
    />
  ) : null;

  return (
    <TimeScope full={{ from: 0, to: end * 1.02 }} clock="elapsed">
      <ChartCardOrBare
        card={named.card}
        actions={menu}
        end={
          props.spansOnly ? null : (
            <>
              <Text fz="xs" c="dimmed" style={{ fontVariantNumeric: "tabular-nums" }}>
                {formatElapsed(end)}
              </Text>
              <SegmentedControl
                size="xs"
                aria-label="Spans shown"
                value={mode}
                onChange={(value) => setMode(value === "all" ? "all" : "critical")}
                data={[
                  { value: "critical", label: "Critical path" },
                  { value: "all", label: "All spans" },
                ]}
              />
            </>
          )
        }
      >
        {props.spansOnly ? null : (
          <TraceSummary spans={spans} services={services} critical={critical} colorBy={colorBy} />
        )}
        <Group gap="var(--graffiti-section-gap)" wrap="nowrap" align="flex-start">
          <Box style={{ flex: 1, minWidth: 0 }}>
            <Waterfall
              {...props}
              tree={tree}
              end={end}
              critical={critical}
              selves={selves}
              showCritical={!props.spansOnly && mode === "critical"}
              colorBy={colorBy}
              selected={selected}
              onPick={pick}
              rowsHandle={rowsHandle}
              chartMenu={menu}
              linked={linked}
              named={named.label}
            />
          </Box>
          {showDetail ? (
            <Box w={280} style={{ flex: "none" }} visibleFrom="md">
              {detailCard}
            </Box>
          ) : null}
        </Group>
        {showDetail ? <Box hiddenFrom="md">{detailCard}</Box> : null}
      </ChartCardOrBare>
    </TimeScope>
  );
}

/** A span's bar: its fill, the edge it gets on the critical path, and its label's ink. */
interface SpanColors {
  readonly fill: ChartPaint;
  readonly edge: ChartPaint;
  readonly ink: ChartPaint;
}

/** A row's fill, edge, and ink, by what color means right now. Errors are always red. */
function spanColors(
  span: TraceSpan,
  colorBy: SpanColorBy,
  service: TraceService | undefined,
  longest: number,
  self: number,
): SpanColors {
  if (span.error || colorBy === "service") {
    const color = span.error ? "red" : (service?.color ?? "gray");
    const fill: ChartPaint = { color, part: "fill" };
    return { fill, edge: { color, part: "edge" }, ink: inkOn(fill) };
  }
  const share = logHeat(colorBy === "duration" ? span.end - span.start : self, longest);
  return {
    fill: { heat: share },
    edge: { color: "plum", part: "edge" },
    ink: inkOn({ heat: share }),
  };
}

function Waterfall({
  spans,
  services,
  traceId,
  startedAt = 0,
  actions,
  maxHeight = 520,
  tree,
  end,
  critical,
  selves,
  showCritical,
  colorBy,
  selected,
  onPick,
  rowsHandle,
  chartMenu,
  linked,
  named,
}: TraceWaterfallProps & {
  tree: ChartTree<TraceSpan>;
  end: number;
  critical: ReadonlySet<string>;
  selves: ReadonlyMap<string, number>;
  showCritical: boolean;
  colorBy: SpanColorBy;
  selected: string | null;
  onPick: (id: string | null) => void;
  rowsHandle: Ref<ChartRowsHandle>;
  chartMenu: () => ReadonlyArray<Action>;
  linked: boolean;
  /** What screen readers call the waterfall. */
  named: string;
}): ReactElement {
  // It renders only inside its own TimeScope, so the time is always there.
  const sync = useScopedTime();
  const link = useChartLink();
  const numbers = numberFormats(useTimeClock().region);
  const longest = useMemo(
    () => spans.reduce((most, span) => Math.max(most, span.end - span.start), 0),
    [spans],
  );
  const { rows } = tree;

  const thing = (span: TraceSpan): LinkedThing => ({
    kind: "span",
    id: span.id,
    label: span.name,
    span: span.id,
    service: span.service,
    at: startedAt + span.start,
    range: { from: startedAt + span.start, to: startedAt + span.end },
  });

  // What another chart points at: a log line or a frame from one of these spans, or the span.
  const hoveredSpan = link.hovered?.span ?? null;
  const linkedSpan = link.selected?.span !== selected ? (link.selected?.span ?? null) : null;

  const layout: ChartRowsLayout<ChartTreeRow<TraceSpan>, TraceSpan> = useCallback(
    (slice, first, frame) => {
      const marks: Array<ChartMark<TraceSpan>> = [];
      slice.forEach((row, offset) => {
        const span = row.node;
        const top = (first + offset) * frame.rowHeight + (frame.rowHeight - BAR) / 2;
        const onPath = critical.has(span.id);
        const opacity = showCritical && !onPath ? 0.35 : 1;
        const colors = spanColors(
          span,
          colorBy,
          services[span.service],
          longest,
          selves.get(span.id) ?? 0,
        );
        marks.push({
          kind: "rect",
          id: span.id,
          datum: span,
          x: span.start,
          w: span.end - span.start,
          y: top,
          h: BAR,
          radius: 3,
          minWidth: 2,
          fill: colors.fill,
          stroke: showCritical && onPath ? colors.edge : undefined,
          lineWidth: 1.25,
          opacity,
          fades: false,
        });
        if (showCritical && onPath) {
          marks.push({
            kind: "rect",
            x: span.start,
            w: span.end - span.start,
            y: top + BAR - 3,
            h: 3,
            radius: 1.5,
            minWidth: 2,
            fill: { color: "grape" },
          });
        }
        marks.push(
          durationLabel({
            text: formatElapsed(span.end - span.start),
            from: span.start,
            to: span.end,
            top,
            height: BAR,
            ink: colors.ink,
            opacity,
          }),
        );
      });
      return marks;
    },
    [critical, showCritical, colorBy, services, longest, selves],
  );

  const select = (span: TraceSpan | null) => {
    onPick(span?.id ?? null);
    link.select(span ? thing(span) : null);
  };

  const actionsFor = (span: TraceSpan): ReadonlyArray<Action> => {
    return [
      zoomToAction(() => sync.setView(paddedRange(span))),
      ...(linked
        ? [
            {
              group: "open",
              label: "Show its log lines",
              icon: ListMagnifyingGlassIcon,
              onSelect: () => select(span),
            } satisfies Action,
          ]
        : []),
      ...(actions?.(span) ?? []),
      copyAction("span ID", span.id),
      copyAction("span name", span.name),
      ...(traceId ? [copyAction("trace ID", traceId)] : []),
      ...tree.actions(span.id),
    ];
  };

  const describe = (span: TraceSpan) =>
    `${span.name}, ${services[span.service]?.label ?? span.service}, ${formatElapsed(span.end - span.start)}${critical.has(span.id) ? ", on the critical path" : ""}${span.error ? `, failed: ${span.error}` : ""}`;

  const tooltip = (span: TraceSpan): ChartTip => ({
    label: span.name,
    items: [
      {
        id: "service",
        label: services[span.service]?.label ?? span.service,
        value: formatElapsed(span.end - span.start),
        color: paintCss({ color: span.error ? "red" : (services[span.service]?.color ?? "gray") }),
      },
      { id: "self", label: "Self time", value: formatElapsed(selves.get(span.id) ?? 0) },
      { id: "start", label: "Starts at", value: formatElapsed(span.start) },
      ...(critical.has(span.id)
        ? [{ id: "critical", label: "On the critical path", color: paintCss({ color: "grape" }) }]
        : []),
      ...(span.error ? [{ id: "error", label: span.error, color: paintCss("error") }] : []),
    ],
  });

  const failed = spans.filter((each) => each.error).length;
  const longestSpan = spans.reduce<TraceSpan | undefined>(
    (most, each) => (!most || each.end - each.start > most.end - most.start ? each : most),
    undefined,
  );

  return (
    <ChartRows<ChartTreeRow<TraceSpan>, TraceSpan>
      ref={rowsHandle}
      label={named}
      summary={`${numbers.number(spans.length)} spans over ${formatElapsed(end)}${longestSpan ? `; the longest is ${longestSpan.name} at ${formatElapsed(longestSpan.end - longestSpan.start)}` : ""}; ${numbers.number(critical.size)} on the critical path; ${failed === 0 ? "none failed" : `${numbers.number(failed)} failed`}.`}
      rows={rows}
      rowKey={(row) => row.node.id}
      rowHeight={ROW}
      maxHeight={maxHeight}
      header={<TimeAxis />}
      x={{
        domain: [0, end * 1.02],
        spec: { type: "time", clock: "elapsed", origin: 0 },
        zoom: true,
        grid: true,
      }}
      layout={layout}
      nameWidth={NAMES}
      name={(row) => (
        <SpanName
          span={row.node}
          service={services[row.node.service]}
          dim={showCritical && !critical.has(row.node.id)}
          actions={() => actionsFor(row.node)}
        />
      )}
      tree={tree}
      selectableRows
      rowOf={tree.rowOf}
      linkedRows={[hoveredSpan, linkedSpan].filter((id) => id !== null)}
      describe={describe}
      tooltip={tooltip}
      actions={actionsFor}
      chartActions={chartMenu}
      link={thing}
      selected={selected}
      onSelect={(span) => onPick(span?.id ?? null)}
      navigate={(span, direction) => {
        const index = tree.rowOf(span.id);
        if (direction === "up" || direction === "down") {
          return rows[index + (direction === "down" ? 1 : -1)]?.node.id ?? null;
        }
        if (rows[index]?.hasChildren) {
          tree.setOpen(span.id, direction === "right");
        }
        return span.id;
      }}
    />
  );
}

/** A span's range, padded a little, for zooming to it. */
function paddedRange(span: TraceSpan): TimeRange {
  const [from, to] = padInterval([span.start, span.end]);
  return { from, to };
}

/** A span's name in the names column: its service's swatch, the name, and an error dot. */
function SpanName({
  span,
  service,
  dim,
  actions,
}: {
  span: TraceSpan;
  service: TraceService | undefined;
  dim: boolean;
  actions: () => ReadonlyArray<Action>;
}): ReactElement {
  return (
    <ContextMenu actions={actions} label="Span">
      <span
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          width: "100%",
          minWidth: 0,
          paddingRight: 6,
          opacity: dim ? 0.45 : 1,
        }}
      >
        <span
          aria-hidden
          style={{
            width: 8,
            height: 8,
            flex: "none",
            borderRadius: "var(--mantine-radius-xs)",
            background: paintCss(span.error ? "error" : { color: service?.color ?? "gray" }),
          }}
        />
        <Text ff="monospace" fz="xs" truncate style={{ flex: 1, minWidth: 0, userSelect: "text" }}>
          {span.name}
        </Text>
        {span.error ? <StatusDot state="outage" size={8} label="Failed" /> : null}
      </span>
    </ContextMenu>
  );
}

function SpanDetail({
  span,
  service,
  self,
  critical,
  actions,
  linked,
}: {
  span: TraceSpan;
  service: TraceService | undefined;
  self: number;
  critical: boolean;
  actions: ReadonlyArray<Action>;
  linked: boolean;
}): ReactElement {
  const links = actions.filter((action) => action.href !== undefined);
  return (
    <Card>
      <Stack gap={12}>
        <Group gap={8} wrap="nowrap">
          <Mark
            color={span.error ? "red" : (service?.color ?? "gray")}
            icon={span.error ? WarningCircleIcon : service?.icon}
            size="sm"
          />
          <Stack gap={0} style={{ minWidth: 0 }}>
            <Text fz="sm" fw={600} ff="monospace" truncate>
              {span.name}
            </Text>
            <Text fz="xs" c="dimmed">
              {service?.label ?? span.service}
            </Text>
          </Stack>
        </Group>
        {critical || span.error ? (
          <Group gap={6}>
            {critical ? (
              <Badge size="xs" tone="accent" icon={<PathIcon size={10} weight="bold" />}>
                Critical path
              </Badge>
            ) : null}
            {span.error ? (
              <Badge size="xs" tone="danger">
                {span.error}
              </Badge>
            ) : null}
          </Group>
        ) : null}
        <Stack gap={6}>
          <DetailRow label="Duration" value={formatElapsed(span.end - span.start)} />
          <DetailRow label="Self time" value={formatElapsed(self)} />
          <DetailRow label="Starts at" value={formatElapsed(span.start)} />
          {Object.entries(span.attributes ?? {}).map(([key, value]) => (
            <DetailRow key={key} label={key} value={value} mono />
          ))}
        </Stack>
        {!linked && links.length > 0 ? (
          <Group gap={12}>
            {links.map((action) => (
              <Anchor key={action.label} href={action.href} fz="sm">
                <Group gap={4} wrap="nowrap">
                  <action.icon size={14} />
                  {action.label}
                </Group>
              </Anchor>
            ))}
          </Group>
        ) : null}
      </Stack>
    </Card>
  );
}

function DetailRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <Group gap={12} wrap="nowrap" justify="space-between" align="flex-start">
      <Text fz="xs" c="dimmed" ff={mono ? "monospace" : "text"}>
        {label}
      </Text>
      <Text fz="xs" fw={500} ta="right" style={{ fontVariantNumeric: "tabular-nums" }}>
        {value}
      </Text>
    </Group>
  );
}

/** The trace's counts and the key over the waterfall. */
function TraceSummary({
  spans,
  services,
  critical,
  colorBy,
}: {
  spans: ReadonlyArray<TraceSpan>;
  services: Readonly<Record<string, TraceService>>;
  critical: ReadonlySet<string>;
  colorBy: SpanColorBy;
}): ReactElement {
  const numbers = numberFormats(useTimeClock().region);
  const used = [...new Set(spans.map((span) => span.service))];
  const heat =
    colorBy === "duration"
      ? (["Shorter", "Longer"] as const)
      : (["Less self time", "More self time"] as const);
  return (
    <Group gap={16} wrap="wrap">
      <Group gap={6} wrap="nowrap">
        <RowsIcon size={14} color={paintCss("axis")} />
        <Text fz="xs" c="dimmed">
          {numbers.compact(spans.length)} spans
        </Text>
      </Group>
      <Group gap={6} wrap="nowrap">
        <PathIcon size={14} color={paintCss({ color: "grape" })} />
        <Text fz="xs" c="dimmed">
          {numbers.compact(critical.size)} on the critical path
        </Text>
      </Group>
      <ChartLegend
        align="start"
        items={
          colorBy === "service"
            ? used.map((key) => ({
                id: key,
                label: services[key]?.label ?? key,
                color: paintCss({ color: services[key]?.color ?? "gray" }),
              }))
            : [
                { id: "low", label: heat[0], color: paintCss({ heat: 0.25 }) },
                { id: "high", label: heat[1], color: paintCss({ heat: 1 }) },
                { id: "failed", label: "Failed", color: paintCss({ color: "red" }) },
              ]
        }
      />
    </Group>
  );
}
