import { numberFormats } from "@graffiti/shared/format/format.js";
import { timeOfDayLabel } from "@graffiti/shared/time/time.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import type { Action } from "@graffiti/ui/actions";
import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { Mark } from "@graffiti/ui/Mark";
import { OverlapStack } from "@graffiti/ui/OverlapStack";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Group, Stack, Text } from "@mantine/core";
import {
  EyeIcon,
  EyeSlashIcon,
  FunnelIcon,
  HandPalmIcon,
  ListBulletsIcon,
  ListMagnifyingGlassIcon,
  RowsIcon,
  ScrollIcon,
  TagIcon,
  TreeViewIcon,
  WarningCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import type { ChartLegendItem, ChartLegendMark } from "../ChartLegend.tsx";
import { colorByAction, copyAction, zoomToAction } from "../core/actions.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartTip } from "../core/Chart.tsx";
import { ChartRows } from "../core/ChartRows.tsx";
import type { ChartRowStackedName, ChartRowsLayout } from "../core/ChartRows.tsx";
import { formatElapsed } from "../core/format.ts";
import { useChartSelection } from "../core/internal/chartState.ts";
import { squircle } from "../core/internal/draw.ts";
import type { ChartRowTree } from "../core/internal/tree.ts";
import { useChartLink, useLinked } from "../core/link.tsx";
import type { LinkedKind, LinkedThing } from "../core/link.tsx";
import { paintCss, rowBarPaint, chartSeriesColor } from "../core/paint.ts";
import type { ChartColor } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import { useScopedTime } from "../core/time.tsx";
import type { TimeClock, TimeControls, TimeRange } from "../core/time.tsx";
import { TimeAxis } from "../core/TimeAxis.tsx";
import { TimeScope } from "../core/TimeScope.tsx";
import { initials, personAvatarTint, personColor } from "../internal/person.ts";
import {
  DEFAULT_LANE_OPTIONS,
  STEP_ROWS,
  laneRows,
  stepItem,
  touches,
  waitingLanes,
} from "./laneRows.ts";
import type {
  EventLane,
  LaneColorMode,
  LaneDetail,
  LaneItem,
  LaneKind,
  LaneOpen,
  LaneOptions,
  LanePerson,
  LaneRow,
  LaneSection,
  LaneStep,
} from "./laneRows.ts";

export type {
  EventLane,
  LaneColorMode,
  LaneDetail,
  LaneItem,
  LaneKind,
  LaneModel,
  LanePerson,
  LaneSection,
  LaneStep,
} from "./laneRows.ts";
import { ChartButton } from "../internal/ChartButton.tsx";

/** An item and the lane it's in: what each mark points at. */
interface LaneHit {
  readonly item: LaneItem;
  readonly lane: EventLane;
}

/** One of the open item's steps: what each mark under its lane points at. */
interface LaneStepHit {
  readonly open: LaneOpen;
  readonly step: LaneStep;
  readonly id: string;
}

const ROW = 24;
const BAR = 16;
const RADIUS = 3;
const MINUTE = 60_000;
const NO_SECTIONS: ReadonlyArray<LaneSection> = [];
const NO_COLOR_MODES: ReadonlyArray<LaneColorMode> = [];

/**
 * The lanes, named by a `card` whose ⋯ holds their menu (a rows mark, blue, unless the card names
 * another), or by a `label` alone, drawn bare, where right-click opens the menu.
 */
export type EventLanesProps = EventLanesOwnProps & ChartCardOrLabel;

interface EventLanesOwnProps {
  lanes: ReadonlyArray<EventLane>;
  /** How each kind of item looks, its steps' kinds included. */
  kinds: Readonly<Record<string, LaneKind>>;
  /** The whole time the lanes cover; inside a `TimeSync`, its range is used instead. */
  range: TimeRange;
  /** A wall clock, or time since the range's start, for a run or a trace. */
  clock?: TimeClock | undefined;
  sections?: ReadonlyArray<LaneSection> | undefined;
  /** More ways to color items, beside Kind and Lane; the first is on to begin with. */
  colorModes?: ReadonlyArray<LaneColorMode> | undefined;
  /** More items for the lanes' menu, before Color by. */
  chartActions?: (() => ReadonlyArray<Action>) | undefined;
  /**
   * The word for a lane ("thread"), to draw facts over the lanes: their owners' faces, how many
   * there are, how many wait on you, how many items failed, and each kind's `tally`.
   */
  facts?: string | undefined;
  /** The time axis over the lanes; off when a shared one sits above several charts. */
  axis?: boolean | undefined;
  /** The legend under the lanes. */
  legend?: boolean | undefined;
  /** The labels' column beside the lanes; narrower than 640px, each label sits above its lane instead. */
  labelWidth?: number | undefined;
  /** What the items are to linked charts. */
  linkKind?: LinkedKind | undefined;
  /**
   * A lasting item's steps, shown under its lane while it's selected, each stretched over the
   * plot's width by its share of the item. Keep its identity stable.
   */
  detail?: LaneDetail | undefined;
  /** An item to open on, already selected. */
  initialSelected?: string | null | undefined;
  /** The selected item's id, when the page keeps the selection; the lanes keep their own otherwise. */
  selected?: string | null | undefined;
  onSelect?: ((item: LaneItem | null) => void) | undefined;
  /** An item's own links and actions, in its menu. */
  actions?: ((item: LaneItem) => ReadonlyArray<Action>) | undefined;
  /** Names inside bars wide enough; off for lanes whose bars say what they are by color. */
  itemLabels?: boolean | undefined;
  /**
   * The tallest the lanes grow, their axis and legend included; past it they scroll, drawing only
   * the rows in view.
   */
  maxHeight?: number | undefined;
}

/**
 * Things that happen over time, a lane per source, on one time axis: bars for what lasted,
 * striped for waiting, and points as dots, icons, rings, or a person's face. Lanes carry a mark,
 * a title, and an owner, and sit in sections with children under their parent lane, however deep.
 * Selecting an item with `detail` shows its steps under its lane. Works alone or in a `TimeSync`
 * beside other charts, and inside a `ChartLink`, picking something some lanes touch narrows to
 * those lanes.
 */
export function EventLanes(props: EventLanesProps): ReactElement {
  return (
    <TimeScope full={props.range} clock={props.clock}>
      <ScopedLanes {...props} />
    </TimeScope>
  );
}

/** The lanes inside their `TimeScope`, which always gives them a time model. */
function ScopedLanes(props: EventLanesProps): ReactElement {
  return <Lanes {...props} sync={useScopedTime()} />;
}

function Lanes({
  sync,
  lanes,
  kinds,
  sections = NO_SECTIONS,
  colorModes = NO_COLOR_MODES,
  chartActions: moreActions,
  facts,
  axis = true,
  legend = true,
  labelWidth = 132,
  linkKind = "event",
  detail,
  initialSelected,
  selected: pageSelected,
  onSelect,
  actions,
  itemLabels = true,
  maxHeight = 520,
  ...named
}: EventLanesProps & { sync: TimeControls }): ReactElement {
  const { card, label } = resolveChartCard(named, { icon: RowsIcon, color: "blue" });
  const clock = useTimeClock();
  const numbers = numberFormats(clock.region);
  const link = useChartLink();
  const linked = useLinked();
  const [options, setOptions] = useState<LaneOptions>(() => ({
    ...DEFAULT_LANE_OPTIONS,
    colorBy: colorModes[0]?.value ?? "kind",
  }));
  const [selectedId, setOwnSelected] = useChartSelection(pageSelected, initialSelected);
  const [filter, setFilter] = useState<LinkedThing | null>(null);
  const keep = useMemo(
    () => (filter ? (lane: EventLane) => touches(lane, filter.id) : undefined),
    [filter],
  );

  const selected = useMemo(() => {
    const found = findItem(lanes, selectedId);
    return found && (keep?.(found.lane) ?? true) ? found : null;
  }, [lanes, selectedId, keep]);
  const open = useMemo((): LaneOpen | null => {
    const { item, lane } = selected ?? {};
    if (!item || !lane || item.end === undefined || item.end <= item.start || !detail) {
      return null;
    }
    const steps = detail(item, lane);
    return steps && steps.length > 0 ? { lane, item, steps } : null;
  }, [selected, detail]);

  // What another chart picked, when some lanes touch it: the lanes narrow to those, and stay
  // narrowed while someone selects inside them, until the chip clears it or another pick replaces it.
  const ownIds = useMemo(() => {
    const ids = new Set(lanes.flatMap((lane) => [lane.id, ...lane.items.map((item) => item.id)]));
    open?.steps.forEach((_step, index) => ids.add(stepId(open.item, index)));
    return ids;
  }, [lanes, open]);
  const [seen, setSeen] = useState(link.selected);
  if (link.selected !== seen) {
    setSeen(link.selected);
    const picked = link.selected;
    if (picked && !ownIds.has(picked.id)) {
      setFilter(lanes.some((lane) => touches(lane, picked.id)) ? picked : null);
    }
  }
  const pointedAt = link.hovered && !ownIds.has(link.hovered.id) ? link.hovered.id : null;

  const rows = useMemo(
    () => laneRows(lanes, sections, options, open, keep),
    [lanes, sections, options, open, keep],
  );
  // Each bar's row, and each lane's first row by its key, for washing the lanes others point at.
  const rowOfItem = useMemo(() => {
    const found = new Map<string, number>();
    rows.forEach((row, index) => {
      if (row.kind === "lane" && row.slot === 0) {
        found.set(row.key, index);
      }
      if (row.kind === "lane") {
        for (const item of row.lane.items) {
          if ((row.slotOf.get(item.id) ?? 0) === row.slot) {
            found.set(item.id, index);
          }
        }
      }
    });
    return found;
  }, [rows]);

  const modes = useMemo(() => new Map(colorModes.map((mode) => [mode.value, mode])), [colorModes]);
  const colorOf = useCallback(
    (item: LaneItem, lane: EventLane, index: number): ChartColor => {
      if (item.error) {
        return "red";
      }
      const mode = modes.get(options.colorBy);
      if (mode) {
        return mode.color(item, lane);
      }
      return options.colorBy === "lane"
        ? (lane.color ?? chartSeriesColor(index))
        : (item.color ?? kinds[item.kind]?.color ?? "gray");
    },
    [modes, options.colorBy, kinds],
  );

  const { from, to } = sync.full;
  const domain = useMemo(() => [from, to] as const, [from, to]);
  const layout: ChartRowsLayout<LaneRow, LaneHit> = useCallback(
    (laidOut, first, frame) => {
      const marks: Array<ChartMark<LaneHit>> = [];
      const points: Array<ChartMark<LaneHit>> = [];
      laidOut.forEach((row, offset) => {
        const top = (first + offset) * frame.rowHeight;
        if (row.kind === "section") {
          marks.push({
            kind: "rect",
            x: domain[0],
            y: top,
            w: domain[1] - domain[0],
            h: frame.rowHeight,
            fill: "empty",
            layer: "back",
          });
          return;
        }
        if (row.kind === "detail") {
          return;
        }
        const { lane } = row;
        if (row.slot === row.slots - 1) {
          marks.push({ kind: "rule", axis: "y", at: top + frame.rowHeight, layer: "back" });
        }
        for (const item of lane.items) {
          const tone = colorOf(item, lane, row.index);
          const datum = { item, lane };
          if (item.end === undefined) {
            if (row.slot === 0) {
              points.push(
                ...pointMarks(item, kinds[item.kind], tone, datum, top + frame.rowHeight / 2),
              );
            }
            continue;
          }
          if ((row.slotOf.get(item.id) ?? 0) !== row.slot) {
            continue;
          }
          const hatched = item.hatched ?? kinds[item.kind]?.hatched ?? false;
          const paint = rowBarPaint(tone, hatched);
          marks.push({
            kind: "rect",
            id: item.id,
            datum,
            x: item.start,
            y: top + (frame.rowHeight - BAR) / 2,
            w: item.end - item.start,
            h: BAR,
            radius: RADIUS,
            minWidth: 2,
            inset: 0.5,
            fill: paint.fill,
            stroke: paint.stroke,
            hatch: paint.hatch,
            label: itemLabels && !hatched ? { text: item.label } : undefined,
          });
        }
      });
      // Points draw over the bars.
      return [...marks, ...points];
    },
    [colorOf, kinds, itemLabels, domain],
  );

  const thingFor = (hit: LaneHit): LinkedThing => ({
    kind: linkKind,
    id: hit.item.id,
    label: `${hit.lane.label}: ${hit.item.label}`,
    at: hit.item.start,
    range: { from: hit.item.start, to: hit.item.end ?? hit.item.start },
    span: hit.item.span,
    refs: hit.lane.refs,
  });

  const select = (hit: LaneHit | null) => {
    setOwnSelected(hit?.item.id ?? null);
    onSelect?.(hit?.item ?? null);
    sync.setSelection(hit ? rangeAround(hit.item, MINUTE) : null);
  };

  const hide = (lane: EventLane): Action => ({
    group: "other",
    label: "Hide this lane",
    icon: EyeSlashIcon,
    onSelect: () => setOptions({ ...options, hidden: new Set([...options.hidden, lane.id]) }),
  });

  const itemActions = (hit: LaneHit): ReadonlyArray<Action> => {
    const span = hit.item.span;
    return [
      zoomToAction(() => sync.setView(rangeAround(hit.item, 10 * MINUTE))),
      ...(linked && span
        ? [
            {
              group: "open" as const,
              label: "Show its log lines",
              icon: ListMagnifyingGlassIcon,
              onSelect: () => link.select({ kind: "span", id: span, span, label: hit.item.label }),
            },
          ]
        : []),
      ...(actions?.(hit.item) ?? []),
      copyAction("ID", hit.item.id),
      hide(hit.lane),
    ];
  };

  const counts = useMemo(() => laneCounts(lanes, kinds), [lanes, kinds]);
  const menu = (): ReadonlyArray<Action> => {
    const actions: Array<Action> = [
      ...(moreActions?.() ?? []),
      colorByAction(
        options.colorBy,
        [
          ...colorModes.map(({ value, label: name, icon }) => ({ value, label: name, icon })),
          { value: "kind", label: "Kind", icon: TagIcon },
          { value: "lane", label: "Lane", icon: RowsIcon },
        ],
        (colorBy) => setOptions({ ...options, colorBy }),
      ),
    ];
    if (counts.grouped) {
      actions.push({
        group: "other",
        label: options.grouped ? "List lanes flat" : "Group lanes",
        icon: options.grouped ? ListBulletsIcon : TreeViewIcon,
        onSelect: () => setOptions({ ...options, grouped: !options.grouped }),
      });
    }
    if (counts.waiting !== null) {
      actions.push({
        group: "other",
        label: options.waitingOnly ? "Show every lane" : "Only lanes waiting on you",
        icon: options.waitingOnly ? ListBulletsIcon : HandPalmIcon,
        onSelect: () => setOptions({ ...options, waitingOnly: !options.waitingOnly }),
      });
    }
    if (options.hidden.size > 0) {
      actions.push({
        group: "other",
        label: `Show ${numbers.count(options.hidden.size, "hidden lane")}`,
        icon: EyeIcon,
        onSelect: () => setOptions({ ...options, hidden: new Set() }),
      });
    }
    return actions;
  };

  const tree: ChartRowTree<LaneRow> = {
    depth: (row) => (row.kind === "section" ? 0 : row.kind === "lane" ? row.depth : 1),
    expanded: (row) => {
      const id = foldsAs(row);
      return id === null ? undefined : !options.collapsed.has(id);
    },
    toggle: (row, open) => {
      const id = foldsAs(row);
      if (id === null) {
        return;
      }
      const collapsed = new Set(options.collapsed);
      if (open) {
        collapsed.delete(id);
      } else {
        collapsed.add(id);
      }
      setOptions({ ...options, collapsed });
    },
  };

  const when = (at: number) =>
    sync.clock === "elapsed" ? formatElapsed(at - sync.full.from) : timeOfDayLabel(at, clock);
  const tooltip = (hit: LaneHit): ChartTip => {
    const kind = kinds[hit.item.kind];
    const items: Array<ChartTip["items"][number]> = [
      {
        id: "kind",
        label: kind?.label ?? hit.item.kind,
        value: when(hit.item.start),
        color: paintCss({
          color: hit.item.error ? "red" : (hit.item.color ?? kind?.color ?? "gray"),
        }),
      },
    ];
    if (hit.item.end !== undefined) {
      items.push({
        id: "lasted",
        label: "Lasted",
        value: formatElapsed(hit.item.end - hit.item.start),
      });
    }
    if (hit.item.person) {
      items.push({ id: "person", label: hit.item.person.name });
    }
    items.push({ id: "lane", label: hit.lane.label });
    if (hit.item.detail) {
      items.push({ id: "detail", label: hit.item.detail });
    }
    return { label: hit.item.label, items };
  };

  const shown = useMemo(() => {
    let items = 0;
    let laneCount = 0;
    let busiest: EventLane | null = null;
    for (const row of rows) {
      if (row.kind === "lane" && row.slot === 0) {
        laneCount += 1;
        items += row.lane.items.length;
        if (!busiest || row.lane.items.length > busiest.items.length) {
          busiest = row.lane;
        }
      }
    }
    return { items, lanes: laneCount, busiest };
  }, [rows]);
  const summary = `${numbers.count(shown.items, "item")} in ${numbers.count(shown.lanes, "lane")}, from ${when(sync.full.from)} to ${when(sync.full.to)}${shown.busiest ? `; the most in ${shown.busiest.label}, with ${shown.busiest.items.length}` : ""}${counts.waiting === null ? "" : `; ${numbers.number(counts.waiting)} waiting on you`}${counts.failed > 0 ? `; ${numbers.number(counts.failed)} failed` : ""}.`;

  // The lanes touching what another chart points at are washed, as the one under the pointer is.
  const pointedLanes = pointedAt
    ? rows.flatMap((row) =>
        row.kind === "lane" && row.slot === 0 && touches(row.lane, pointedAt) ? [row.key] : [],
      )
    : undefined;

  const name = (row: LaneRow): ReactNode => {
    if (row.kind === "section") {
      return <SectionLabel section={row.section} count={numbers.number(row.count)} />;
    }
    if (row.kind === "detail") {
      return row.line === 0 ? (
        <Group gap={6} wrap="nowrap" pr="xs" style={{ width: "100%" }}>
          <ScrollIcon
            size={14}
            color={paintCss({ color: "cyan", part: "line" })}
            style={{ flex: "none" }}
          />
          <Text fz="xs" c="dimmed" truncate style={{ userSelect: "text" }}>
            {row.item.label}, {formatElapsed((row.item.end ?? row.item.start) - row.item.start)}
          </Text>
        </Group>
      ) : null;
    }
    if (row.slot > 0) {
      return null;
    }
    const lane = row.lane;
    return (
      <ContextMenu label="Lane" actions={() => [hide(lane), ...menu()]}>
        <LaneLabel lane={lane} parent={row.parent} />
      </ContextMenu>
    );
  };

  const legendItems = useMemo(
    () => legendFor(kinds, counts, options.colorBy, modes),
    [kinds, counts, options.colorBy, modes],
  );

  const chip = filter ? (
    <div>
      <ChartButton
        onClick={() => {
          setFilter(null);
          if (link.selected === filter) {
            link.select(null);
          }
        }}
        aria-label={`Show every lane, not only those touching ${filter.label}`}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "calc(var(--mantine-spacing-xs) / 2)",
          padding: "calc(var(--mantine-spacing-xs) / 4) var(--mantine-spacing-xs)",
          borderRadius: "var(--mantine-radius-sm)",
          cornerShape: "squircle",
          background: paintCss({ color: "violet", part: "fill" }),
          color: paintCss({ color: "violet", part: "ink" }),
        }}
      >
        <FunnelIcon size={12} weight="bold" />
        <Text fz="xs" c="inherit">
          {numbers.number(shown.lanes)} touching {filter.label}
        </Text>
        <XIcon size={12} weight="bold" />
      </ChartButton>
    </div>
  ) : null;

  const chart = (
    <ChartRows<LaneRow, LaneHit>
      label={label}
      summary={summary}
      rows={rows}
      rowKey={(row) => row.key}
      rowHeight={ROW}
      maxHeight={maxHeight}
      header={
        axis || chip ? (
          <Stack gap={6}>
            {axis ? <TimeAxis /> : null}
            {chip}
          </Stack>
        ) : undefined
      }
      footer={legend && legendItems ? <ChartLegend align="start" items={legendItems} /> : undefined}
      x={{
        domain,
        spec: { type: "time", clock: sync.clock, origin: sync.full.from },
        zoom: true,
        grid: true,
      }}
      layout={layout}
      name={name}
      nameWidth={labelWidth}
      stackedName={stackedLaneName}
      tree={tree}
      rowOf={(id) => rowOfItem.get(id) ?? -1}
      linkedRows={pointedLanes}
      selected={selected?.item.id ?? null}
      onSelect={select}
      // An item with steps is called out by its outline, its row's wash, and its steps under it,
      // so the rest stay readable around it; without steps, the rest fade back.
      selectionFades={detail === undefined}
      onActivate={(hit) => sync.setView(rangeAround(hit.item, 10 * MINUTE))}
      navigate={(hit, direction) => stepItem(rows, hit, direction)?.id ?? null}
      describe={(hit) =>
        `${hit.lane.label}: ${hit.item.label}, ${kinds[hit.item.kind]?.label ?? hit.item.kind} at ${when(hit.item.start)}${hit.item.end === undefined ? "" : `, lasted ${formatElapsed(hit.item.end - hit.item.start)}`}${hit.item.error ? ", failed" : ""}`
      }
      tooltip={tooltip}
      actions={itemActions}
      chartActions={menu}
      link={thingFor}
      overlay={(ctx, transform, theme) => {
        // What another chart points at, outlined where it falls on these lanes.
        const other = [link.hovered, link.selected].filter(
          (thing): thing is LinkedThing => thing !== null && !ownIds.has(thing.id),
        );
        if (other.length === 0) {
          return;
        }
        rows.forEach((row, index) => {
          if (row.kind !== "lane") {
            return;
          }
          for (const item of row.lane.items) {
            if (
              item.end !== undefined &&
              (row.slotOf.get(item.id) ?? 0) === row.slot &&
              other.some((thing) => matches(item, thing))
            ) {
              const x = transform.x(item.start);
              const y = transform.y(index * ROW) + (ROW - BAR) / 2;
              ctx.strokeStyle = theme.paint({
                color: colorOf(item, row.lane, row.index),
                part: "edge",
              });
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              squircle(
                ctx,
                x + 0.75,
                y + 0.75,
                Math.max(2, transform.x(item.end) - x) - 1.5,
                BAR - 1.5,
                RADIUS,
              );
              ctx.stroke();
            }
          }
        });
      }}
    >
      {(transform) =>
        rows.flatMap((row, index) =>
          row.kind === "detail" && row.line === 0 && open
            ? [
                <Box
                  key={row.key}
                  onClick={(event) => event.stopPropagation()}
                  onPointerDown={(event) => event.stopPropagation()}
                  style={{
                    position: "absolute",
                    top: transform.y(index * ROW),
                    height: STEP_ROWS * ROW,
                    left: 0,
                    right: 0,
                  }}
                >
                  <LaneSteps open={open} kinds={kinds} linkKind={linkKind} hide={hide} />
                </Box>,
              ]
            : [],
        )
      }
    </ChartRows>
  );

  const factsRow = facts ? (
    <LaneFacts noun={facts} counts={counts} waitingOnly={options.waitingOnly} />
  ) : null;
  return (
    <ChartCardOrBare card={card} actions={menu}>
      {factsRow}
      {chart}
    </ChartCardOrBare>
  );
}

/** What the facts, the legend, the summary, and the menu count over every lane. */
interface LaneCounts {
  /** Each owner once, by name, with a photo if any of their lanes gives one. */
  readonly owners: ReadonlyArray<LanePerson>;
  readonly lanes: number;
  /** The lanes Only lanes waiting on you keeps: those waiting, and the lanes over them. */
  readonly waitingShown: number;
  /** Lanes waiting on the viewer; null when no lane says either way. */
  readonly waiting: number | null;
  readonly failed: number;
  /** Each kind used, and whether any of its items lasts. */
  readonly kinds: ReadonlyMap<string, boolean>;
  readonly tallies: ReadonlyArray<{
    readonly key: string;
    readonly kind: LaneKind;
    readonly count: number;
  }>;
  /** Whether any lane sits in a section or under a parent, for the menu's grouping. */
  readonly grouped: boolean;
}

/** The counts over every lane, in one pass over their items. */
function laneCounts(
  lanes: ReadonlyArray<EventLane>,
  kinds: Readonly<Record<string, LaneKind>>,
): LaneCounts {
  const owners = new Map<string, LanePerson>();
  const used = new Map<string, boolean>();
  const perKind = new Map<string, number>();
  const ids = new Set(lanes.map((lane) => lane.id));
  let waiting: number | null = null;
  let failed = 0;
  let grouped = false;
  for (const lane of lanes) {
    if (lane.owner && !owners.get(lane.owner.name)?.image) {
      owners.set(lane.owner.name, lane.owner);
    }
    if (lane.needsYou !== undefined) {
      waiting = (waiting ?? 0) + (lane.needsYou ? 1 : 0);
    }
    grouped ||= lane.section !== undefined || (lane.group !== undefined && ids.has(lane.group));
    for (const item of lane.items) {
      used.set(item.kind, (used.get(item.kind) ?? false) || item.end !== undefined);
      perKind.set(item.kind, (perKind.get(item.kind) ?? 0) + 1);
      if (item.error) {
        failed += 1;
      }
    }
  }
  return {
    owners: [...owners.values()],
    lanes: lanes.length,
    waitingShown: waiting === null ? lanes.length : waitingLanes(lanes).size,
    waiting,
    failed,
    kinds: used,
    tallies: Object.entries(kinds).flatMap(([key, kind]) =>
      kind.tally ? [{ key, kind, count: perKind.get(key) ?? 0 }] : [],
    ),
    grouped,
  };
}

/**
 * The legend for the colors on now: a color mode's own, or under Kind every kind used. Each swatch
 * draws as its marks do: a bar, striped when its kind is, or a kind's point. Failed is always red.
 */
function legendFor(
  kinds: Readonly<Record<string, LaneKind>>,
  counts: LaneCounts,
  colorBy: string,
  modes: ReadonlyMap<string, LaneColorMode>,
): Array<ChartLegendItem> | null {
  const markOf = (color: ChartColor, key: string | undefined): ChartLegendMark => {
    const kind = key === undefined ? undefined : kinds[key];
    return key !== undefined && kind && counts.kinds.get(key) !== true
      ? { kind: "point", color, style: kind.point ?? "dot", icon: kind.icon }
      : { kind: "bar", color, hatched: kind?.hatched };
  };
  const mode = modes.get(colorBy);
  const entries =
    colorBy === "kind"
      ? Object.entries(kinds).flatMap(([key, kind]) =>
          counts.kinds.has(key) ? [{ label: kind.label, color: kind.color, kind: key }] : [],
        )
      : (mode?.legend ?? []);
  const items = [
    ...entries,
    ...(counts.failed > 0 ? [{ label: "Failed", color: "red" as const, kind: undefined }] : []),
  ].map((entry) => ({
    id: entry.label,
    label: entry.label,
    mark: markOf(entry.color, entry.kind),
  }));
  return items.length > 1 ? items : null;
}

/** The lanes' owners' faces and counts, over the lanes. */
function LaneFacts({
  noun,
  counts,
  waitingOnly,
}: {
  noun: string;
  counts: LaneCounts;
  waitingOnly: boolean;
}): ReactElement {
  const numbers = numberFormats(useTimeClock().region);
  return (
    <Group gap="md" wrap="wrap">
      {counts.owners.length > 0 ? (
        <OverlapStack
          size={22}
          items={counts.owners.map((person) => ({
            key: person.name,
            name: person.name,
            mark: (
              <AccountAvatar
                name={person.name}
                src={person.image}
                size={22}
                {...personAvatarTint(person)}
              />
            ),
          }))}
        />
      ) : null}
      <Fact icon={RowsIcon} color="cyan">
        {waitingOnly
          ? `${numbers.number(counts.waitingShown)} of ${numbers.count(counts.lanes, noun)}`
          : numbers.count(counts.lanes, noun)}
      </Fact>
      {counts.waiting === null ? null : (
        <Fact icon={HandPalmIcon} color="yellow">
          {`${numbers.number(counts.waiting)} waiting on you`}
        </Fact>
      )}
      <Fact icon={WarningCircleIcon} color="red">{`${numbers.number(counts.failed)} failed`}</Fact>
      {counts.tallies.map(({ key, kind, count }) => (
        <Fact key={key} icon={kind.icon} color={kind.color}>
          {`${numbers.number(count)} ${kind.tally ?? ""}`}
        </Fact>
      ))}
    </Group>
  );
}

function Fact({
  icon: FactIcon,
  color,
  children,
}: {
  icon: Icon;
  color: ChartColor;
  children: string;
}): ReactElement {
  return (
    <Group gap={6} wrap="nowrap">
      <FactIcon size={14} weight="bold" color={paintCss({ color, part: "line" })} />
      <Text fz="xs" c="dimmed">
        {children}
      </Text>
    </Group>
  );
}

/**
 * The open item's steps across the plot's width, in a chart of their own whose domain is the
 * item, so each step's share of the item is its share of the width, however far the lanes zoom.
 */
function LaneSteps({
  open,
  kinds,
  linkKind,
  hide,
}: {
  open: LaneOpen;
  kinds: Readonly<Record<string, LaneKind>>;
  linkKind: LinkedKind;
  hide: (lane: EventLane) => Action;
}): ReactElement {
  const { item, lane } = open;
  const layout = useCallback(
    (frame: ChartFrame) => stepMarks(open, frame.width, kinds),
    [open, kinds],
  );
  const kindOf = (step: LaneStep) => kinds[step.kind];
  return (
    <Chart<LaneStepHit>
      label={`${lane.label}: ${item.label}, its steps`}
      height={STEP_ROWS * ROW}
      x={{ domain: [item.start, item.end ?? item.start] }}
      y={{ domain: [0, STEP_ROWS * ROW], direction: "down" }}
      layout={layout}
      selectionFades={false}
      describe={({ step }) =>
        `${step.label}, ${kindOf(step)?.label ?? step.kind}, ${formatElapsed(step.end - step.start)}${step.failed ? ", failed" : ""}`
      }
      tooltip={({ step }) => ({
        label: step.label,
        items: [
          {
            id: "kind",
            label: kindOf(step)?.label ?? step.kind,
            value: formatElapsed(step.end - step.start),
            color: paintCss({ color: step.failed ? "red" : (kindOf(step)?.color ?? "gray") }),
          },
        ],
      })}
      actions={({ step }) => [copyAction("step", step.label), hide(lane)]}
      link={({ step, id }) => ({
        kind: linkKind,
        id,
        label: `${lane.label}: ${step.label}`,
        at: step.start,
        range: { from: step.start, to: step.end },
        span: item.span,
        refs: lane.refs,
      })}
    />
  );
}

/** A step's mark id: its item's and its place among the item's steps. */
function stepId(item: LaneItem, index: number): string {
  return `${item.id}:step:${index}`;
}

/** The open item's steps, each with its icon, label, and duration as its width allows. */
function stepMarks(
  open: LaneOpen,
  width: number,
  kinds: Readonly<Record<string, LaneKind>>,
): Array<ChartMark<LaneStepHit>> {
  const marks: Array<ChartMark<LaneStepHit>> = [];
  const perPixel = ((open.item.end ?? open.item.start) - open.item.start) / Math.max(1, width);
  const y = ROW / 4;
  const h = ROW * 1.5;
  open.steps.forEach((step, index) => {
    const kind = kinds[step.kind];
    const color: ChartColor = step.failed ? "red" : (kind?.color ?? "gray");
    const bar = rowBarPaint(color);
    const pixels = (step.end - step.start) / perPixel;
    const id = stepId(open.item, index);
    marks.push({
      kind: "rect",
      id,
      datum: { open, step, id },
      x: step.start,
      w: step.end - step.start,
      y,
      h,
      radius: RADIUS,
      fill: bar.fill,
      stroke: bar.stroke,
      fades: false,
    });
    if (pixels > 18) {
      marks.push({
        kind: "point",
        x: step.start + 11 * perPixel,
        y: y + h / 2,
        r: 9.6,
        icon: step.failed ? WarningCircleIcon : kind?.icon,
        iconPaint: { color, part: "ink" },
      });
    }
    if (pixels > 56) {
      marks.push({
        kind: "text",
        x: step.start,
        y: y + h / 2,
        dx: 22,
        text: step.label,
        font: kind?.mono ? "mono" : "ui",
        fill: { color, part: "ink" },
        maxWidth: pixels - (pixels > 140 ? 80 : 28),
      });
    }
    if (pixels > 140) {
      marks.push({
        kind: "text",
        x: step.end,
        y: y + h / 2,
        dx: -6,
        align: "right",
        text: formatElapsed(step.end - step.start),
        fill: { color, part: "ink" },
        opacity: 0.75,
      });
    }
  });
  return marks;
}

/**
 * Where a row's name goes on a phone: a section's heading inside its band, nothing for a lane's
 * later rows of bars or the steps' later rows, and a line above the rest.
 */
/** What a row folds, by id: a section its lanes, a parent its children; other rows nothing. */
function foldsAs(row: LaneRow): string | null {
  if (row.kind === "section") {
    return row.section.id;
  }
  return row.kind === "lane" && row.slot === 0 && row.parent ? row.lane.id : null;
}

function stackedLaneName(row: LaneRow): ChartRowStackedName {
  if (row.kind === "section") {
    return "inside";
  }
  return (row.kind === "lane" && row.slot > 0) || (row.kind === "detail" && row.line > 0)
    ? "none"
    : "line";
}

/** The item with `id` and its lane. */
function findItem(lanes: ReadonlyArray<EventLane>, id: string | null): LaneHit | null {
  if (id === null) {
    return null;
  }
  for (const lane of lanes) {
    const item = lane.items.find((each) => each.id === id);
    if (item) {
      return { item, lane };
    }
  }
  return null;
}

/** What an item covers, or `pad` on each side of a point. */
function rangeAround(item: LaneItem, pad: number): TimeRange {
  return item.end !== undefined && item.end > item.start
    ? { from: item.start, to: item.end }
    : { from: item.start - pad, to: item.start + pad };
}

/** Whether something another chart points at is this item's span, or happened during it. */
function matches(item: LaneItem, thing: LinkedThing): boolean {
  if (thing.span !== undefined && thing.span === item.span) {
    return true;
  }
  const range =
    thing.range ?? (thing.at === undefined ? undefined : { from: thing.at, to: thing.at });
  return range !== undefined && range.from <= (item.end ?? item.start) && range.to >= item.start;
}

/**
 * A point's marks: a halo of the panel's color to set it off the bars, then a person's face as a
 * squircle, their photo or their initials on their color, the kind's icon on its color or in a
 * ring, or a dot.
 */
function pointMarks(
  item: LaneItem,
  kind: LaneKind | undefined,
  tone: ChartColor,
  datum: LaneHit,
  y: number,
): Array<ChartMark<LaneHit>> {
  const style = item.person ? "face" : (kind?.point ?? "dot");
  const r = style === "dot" ? (BAR - 6) / 2 : (BAR + 2) / 2;
  const shape = style === "face" ? ("square" as const) : ("dot" as const);
  const halo: ChartMark<LaneHit> = {
    kind: "point",
    x: item.start,
    y,
    r: r + 2,
    shape,
    fill: "panel",
  };
  const base = { kind: "point" as const, id: item.id, datum, x: item.start, y, r, shape };
  if (style === "face" && item.person) {
    const face = item.person.color ?? personColor(item.person.name);
    if (item.person.image) {
      return [halo, { ...base, fill: { color: face, part: "fill" }, photo: item.person.image }];
    }
    return [
      halo,
      { ...base, fill: { color: face, part: "fill" } },
      {
        kind: "text",
        x: item.start,
        y,
        dy: 0.5,
        text: initials(item.person.name),
        align: "center",
        weight: 600,
        size: 9,
        fill: { color: face, part: "ink" },
      },
    ];
  }
  if (style === "dot") {
    return [halo, { ...base, fill: { color: tone } }];
  }
  if (style === "ring") {
    return [
      halo,
      {
        ...base,
        fill: { color: tone, part: "fill" },
        stroke: { color: tone, part: "edge" },
        lineWidth: 1,
        icon: kind?.icon,
        iconPaint: { color: tone, part: "ink" },
      },
    ];
  }
  return [
    halo,
    { ...base, fill: { color: tone }, icon: kind?.icon, iconPaint: { color: tone, part: "fill" } },
  ];
}

function SectionLabel({ section, count }: { section: LaneSection; count: string }): ReactElement {
  return (
    <Group gap="xs" wrap="nowrap" pr="xs" style={{ width: "100%" }}>
      {section.mark ? (
        <Box style={{ display: "grid", placeItems: "center", flex: "none", width: 20, height: 20 }}>
          {section.mark}
        </Box>
      ) : (
        <Mark color={section.color} icon={section.icon} size="xs" />
      )}
      <Text fz="xs" fw={600} truncate style={{ minWidth: 0 }}>
        {section.label}
      </Text>
      <Group gap="xs" wrap="nowrap" ml="auto" style={{ flex: "none" }}>
        {section.end}
        <Text fz="xs" c="dimmed">
          {count}
        </Text>
      </Group>
    </Group>
  );
}

function LaneLabel({ lane, parent }: { lane: EventLane; parent: boolean }): ReactElement {
  return (
    <Group gap="xs" wrap="nowrap" pr="xs" style={{ width: "100%", height: "100%" }}>
      <LaneMark lane={lane} />
      <Text
        fz="xs"
        fw={parent ? 600 : 400}
        truncate
        style={{ minWidth: 0, flex: 1, userSelect: "text" }}
      >
        {lane.label}
      </Text>
      {lane.meta ? (
        <Text fz="xs" c="dimmed" style={{ flex: "none" }}>
          {lane.meta}
        </Text>
      ) : null}
      {lane.owner ? (
        <Box style={{ flex: "none", display: "grid" }}>
          <AccountAvatar
            name={lane.owner.name}
            src={lane.owner.image}
            size={16}
            {...personAvatarTint(lane.owner)}
          />
        </Box>
      ) : null}
    </Group>
  );
}

/** What starts a lane's label: its model, its person, or its icon. */
function LaneMark({ lane }: { lane: EventLane }): ReactElement | null {
  if (lane.model) {
    return "mark" in lane.model ? (
      <Box style={{ display: "grid", placeItems: "center", flex: "none", width: 20, height: 20 }}>
        {lane.model.mark}
      </Box>
    ) : (
      <Mark color={lane.model.color} icon={lane.model.icon} size="xs" label={lane.model.label} />
    );
  }
  if (lane.avatar) {
    return (
      <AccountAvatar
        name={lane.avatar.name}
        src={lane.avatar.image}
        size={20}
        style={{ flex: "none" }}
        {...personAvatarTint(lane.avatar)}
      />
    );
  }
  return lane.icon ? <Mark color={lane.color ?? "gray"} icon={lane.icon} size="xs" /> : null;
}
