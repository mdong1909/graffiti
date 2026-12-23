import { numberFormats } from "@graffiti/shared/format/format.js";
import type { Action } from "@graffiti/ui/actions";
import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Group, Stack, Text } from "@mantine/core";
import {
  ArrowsDownUpIcon,
  CaretDownIcon,
  CaretRightIcon,
  FireIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactElement } from "react";

import { ChartButton } from "../ChartButton.tsx";
import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { copyAction, resetZoomAction, zoomToAction } from "../core/actions.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartTip } from "../core/Chart.tsx";
import { useChartState } from "../core/chartState.ts";
import { formatChange, formatElapsed } from "../core/format.ts";
import { ChartLinkSource, useChartLink, useLinked } from "../core/link.tsx";
import type { LinkedThing } from "../core/link.tsx";
import { markId } from "../core/markId.ts";
import { easedHeat, paintCss } from "../core/paint.ts";
import type { ChartColor } from "../core/paint.ts";
import { useScopedTimeView } from "../core/time.tsx";
import { TimeAxis } from "../core/TimeAxis.tsx";
import { TimeScope } from "../core/TimeScope.tsx";
import { isZoomed, padInterval } from "../core/transform.ts";
import type { ChartView } from "../core/transform.ts";
import type { ChartInterval } from "../scale.ts";
import {
  FRAME_ROW,
  OVERVIEW_HEIGHT,
  flameChartMarks,
  flameDetail,
  longTaskMarks,
  mergeBelow,
  overviewMarks,
} from "./flameChartLayout.ts";
import type { OverviewTask } from "./flameChartLayout.ts";
import {
  ALL_STACKS,
  callersOfFrame,
  changeBetween,
  colorByChoices,
  framePaint,
  functionTotals,
  functionWhere,
  heatByFunction,
  indexProfile,
  mergeStacks,
  nodesByKey,
} from "./profile.ts";
import type {
  FramePaint,
  FunctionTotal,
  IndexedFrame,
  ProfileFrame,
  Profile,
  ProfileColorBy,
  ProfileIndex,
  ProfileThread,
} from "./profile.ts";
import { profileColorByAction, profileFunctionActions } from "./profileActions.ts";
import { ProfileLegend } from "./ProfileLegend.tsx";
import { LONG_TASK, longTasks, profileActivity, profileTracks } from "./tracks.ts";

/**
 * A flame chart, named by a `card` (what was profiled, as its title: "GET /threads/:thread, CPU";
 * a fire mark, orange, unless the card names another) or by a `label` alone, drawn bare.
 */
export type FlameChartProps = FlameChartOwnProps & ChartCardOrLabel;

/** One call on a thread: what the flame chart selects and its menus are about. */
export interface FlameChartFrame {
  /** The call's index in the profile's `frames`, as a string. */
  readonly id: string;
  readonly thread: ProfileThread;
  /** The call as the profile lists it. */
  readonly node: ProfileFrame;
  /** When it started and how long it ran, in milliseconds. */
  readonly start: number;
  readonly duration: number;
}

interface FlameChartOwnProps {
  /** The profile; one with `threads` draws a track per thread. */
  profile: Profile;
  /** The run before, so frames can be colored by how much they changed. */
  previous?: Profile | undefined;
  /** A function whose frames start lit, as picking it in the hottest functions does. */
  initialHighlight?: string | undefined;
  /**
   * The selected call's id, when the page keeps it; the chart keeps its own otherwise. Selecting a
   * call zooms to it.
   */
  selected?: string | null | undefined;
  /** The call selected, and zoomed to, to start with. */
  initialSelected?: string | null | undefined;
  onSelect?: ((frame: FlameChartFrame | null) => void) | undefined;
  /**
   * The app's ways to open a call's function elsewhere, in its frame's menu, and in a hottest
   * function's menu for that function's longest call.
   */
  actions?: ((frame: FlameChartFrame) => ReadonlyArray<Action>) | undefined;
  /** How long a task on a main thread runs, in milliseconds, before it's marked long; 50 by default. */
  longTask?: number | undefined;
}

/** One thread's frames, indexed, with its long tasks. */
interface Track {
  readonly thread: ProfileThread;
  readonly index: ProfileIndex;
  readonly long: ReadonlyArray<IndexedFrame>;
  /** Each frame's index in the whole profile's frames; null when they're the same. */
  readonly origin: ReadonlyArray<number> | null;
}

/** One call on its thread's track. */
interface TrackCall {
  readonly track: Track;
  readonly frame: IndexedFrame;
}

/** A function's longest call on any thread, for a menu about the function as a whole. */
function longestCall(tracks: ReadonlyArray<Track>, fn: string): TrackCall | undefined {
  let longest: TrackCall | undefined;
  let duration = -1;
  for (const track of tracks) {
    for (const frame of track.index.frames) {
      if (frame.frame.fn === fn && frame.frame.end - frame.frame.start > duration) {
        longest = { track, frame };
        duration = frame.frame.end - frame.frame.start;
      }
    }
  }
  return longest;
}

/** A frame's id: its index in the whole profile's frames. */
function frameId(track: Track, frame: IndexedFrame): string {
  return String(track.origin ? track.origin[frame.index] : frame.index);
}

/** The track and frame an id names, or null when no track draws it. */
function frameById(
  tracks: ReadonlyArray<Track>,
  id: string | null,
): { readonly track: Track; readonly frame: IndexedFrame } | null {
  const at = Number(id);
  if (id === null || !Number.isInteger(at)) {
    return null;
  }
  for (const track of tracks) {
    const local = track.origin ? track.origin.indexOf(at) : at;
    const frame = track.index.frames[local];
    if (frame) {
      return { track, frame };
    }
  }
  return null;
}

/**
 * A CPU profile in time order, as a browser's performance panel draws one: an overview of how busy
 * its threads were, over a track per thread where each call is a bar under its caller on the
 * elapsed time axis, colored by its function's own time, its package, or its change from the
 * previous run. Long tasks on a main thread get a red corner and their time past the budget
 * striped, and a red mark in the overview. Dragging across the overview zooms every track to that
 * stretch. Frames too small to see merge, laid out again only when zoom crosses a level of detail.
 * Clicking a frame selects and zooms to it, the arrow keys walk callers, callees, and neighbors,
 * and the hottest functions beside it light their frames. It shares the `TimeSync` around it, or
 * keeps its own.
 */
export function FlameChart(props: FlameChartProps): ReactElement {
  const threshold = props.longTask ?? LONG_TASK;
  const tracks = useMemo(
    () =>
      profileTracks(props.profile).map(({ thread, profile, origin }) => {
        const index = indexProfile(profile);
        return { thread, index, origin, long: thread.main ? longTasks(index, threshold) : [] };
      }),
    [props.profile, threshold],
  );
  const end = tracks.reduce((latest, track) => Math.max(latest, track.index.end), 0);
  const full = useMemo(() => ({ from: 0, to: end }), [end]);
  return (
    <TimeScope full={full} clock="elapsed">
      <FlameChartCard {...props} tracks={tracks} end={end} threshold={threshold} />
    </TimeScope>
  );
}

const SOURCE = "flame-chart";

function describeFrame(index: ProfileIndex, frame: IndexedFrame): string {
  const caller = frame.frame.parent === null ? undefined : index.frames[frame.frame.parent];
  const total = frame.frame.end - frame.frame.start;
  return `${frame.frame.fn}, ${formatElapsed(total)} in all, ${formatElapsed(frame.self)} its own${caller ? `, called by ${caller.frame.fn}` : ""}.`;
}

/** Each function's totals across every track, added up. */
function allTotals(tracks: ReadonlyArray<Track>): Array<FunctionTotal> {
  const sum = new Map<string, { self: number; total: number }>();
  for (const track of tracks) {
    for (const each of functionTotals(track.index)) {
      const entry = sum.get(each.fn) ?? { self: 0, total: 0 };
      entry.self += each.self;
      entry.total += each.total;
      sum.set(each.fn, entry);
    }
  }
  return [...sum].map(([fn, entry]) => ({ fn, ...entry }));
}

/** How each stack on each track changed from the run before, by track and stack key. */
function changesFrom(
  tracks: ReadonlyArray<Track>,
  previous: Profile,
): Map<string, Map<string, { change: number; only: boolean }>> {
  const before = new Map(
    profileTracks(previous).map(({ thread, profile }) => [
      thread.id,
      nodesByKey(mergeStacks(indexProfile(profile))),
    ]),
  );
  return new Map(
    tracks.map((track) => {
      const was = before.get(track.thread.id);
      const now = nodesByKey(mergeStacks(track.index));
      return [
        track.thread.id,
        new Map(
          [...now].map(([key, node]) => {
            const then = was?.get(key)?.total;
            return [key, { change: changeBetween(node.total, then), only: then === undefined }];
          }),
        ),
      ];
    }),
  );
}

function FlameChartCard({
  profile,
  previous,
  initialHighlight,
  selected: pageSelected,
  initialSelected = null,
  onSelect,
  actions,
  tracks,
  end,
  threshold,
  ...props
}: FlameChartProps & {
  tracks: ReadonlyArray<Track>;
  end: number;
  threshold: number;
}): ReactElement {
  const sync = useScopedTimeView();
  const reader = useTimeClock();
  const link = useChartLink();
  const linked = useLinked();
  const [colorBy, setColorBy] = useState<ProfileColorBy>("heat");
  const [rootBelow, setRootBelow] = useState(false);
  const named = resolveChartCard(props, { icon: FireIcon, color: "orange" });
  const title = named.label;
  // A frame picked in one profile means nothing in the next.
  const [ownSelected, setOwnSelected] = useChartState<string | null>(initialSelected, [tracks]);
  const selectedId = pageSelected === undefined ? ownSelected : pageSelected;
  const selected = useMemo(() => frameById(tracks, selectedId), [tracks, selectedId]);
  const [highlight, setHighlight] = useState<string | null>(initialHighlight ?? null);
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const totals = useMemo(() => allTotals(tracks), [tracks]);
  const heat = useMemo(() => heatByFunction(totals), [totals]);
  const changes = useMemo(
    () => (previous ? changesFrom(tracks, previous) : null),
    [tracks, previous],
  );
  const anyNew = useMemo(
    () => [...(changes?.values() ?? [])].some((map) => [...map.values()].some((each) => each.only)),
    [changes],
  );
  const threaded = (profile.threads?.length ?? 0) > 0;
  const full: ChartInterval = useMemo(() => [0, end], [end]);

  const zoomTo = useCallback(
    (from: number, to: number) => {
      const [a, b] = padInterval([from, to]);
      sync.setView({ from: a, to: b });
    },
    [sync],
  );

  // A span picked in another chart, like a trace, zooms to every frame of it here.
  const picked = link.selected;
  const pickedSpan =
    picked && picked.kind !== "frame" && !link.fromHere(picked)
      ? picked.kind === "span"
        ? picked.id
        : (picked.span ?? null)
      : null;
  useEffect(() => {
    if (pickedSpan === null) {
      return;
    }
    let from = Infinity;
    let to = -Infinity;
    for (const track of tracks) {
      for (const { frame } of track.index.frames) {
        if (frame.span === pickedSpan) {
          from = Math.min(from, frame.start);
          to = Math.max(to, frame.end);
        }
      }
    }
    if (from < to) {
      zoomTo(from, to);
    }
  }, [pickedSpan, tracks, zoomTo]);

  const choices = colorByChoices(profile, previous !== undefined);
  const chartActions = (): Array<Action> => [
    profileColorByAction(colorBy, choices, setColorBy),
    {
      group: "other",
      label: rootBelow ? "Root on top" : "Root below",
      icon: ArrowsDownUpIcon,
      onSelect: () => setRootBelow(!rootBelow),
    },
  ];
  const zoomed = isZoomed([sync.view.from, sync.view.to], full);
  const datumOf = (track: Track, frame: IndexedFrame): FlameChartFrame => {
    const id = frameId(track, frame);
    return {
      id,
      thread: track.thread,
      node: profile.frames[Number(id)] ?? frame.frame,
      start: frame.frame.start,
      duration: frame.frame.end - frame.frame.start,
    };
  };
  /**
   * A function's menu. `at` is the call it was opened on, which it can zoom to; `opens` is the call
   * the app's own actions are for, `at` unless the menu is for the function as a whole.
   */
  const menuFor = (fn: string, at?: TrackCall, opens: TrackCall | undefined = at): Array<Action> =>
    profileFunctionActions({
      fn,
      profile,
      zoom: at ? zoomToAction(() => zoomTo(at.frame.frame.start, at.frame.frame.end)) : undefined,
      open: opens ? actions?.(datumOf(opens.track, opens.frame)) : undefined,
      span: at?.frame.frame.span,
      showSpan: linked ? (span) => link.select({ kind: "span", id: span, label: span }) : undefined,
      compare: previous ? () => setColorBy("diff") : undefined,
    });

  const hottest = totals[0] ? [...totals].sort((a, b) => b.self - a.self)[0] : undefined;
  const selectedTrack = selected?.track;
  const selectedFrame = selected?.frame;
  // The call last zoomed to, so a selection zooms once however it arrived.
  const zoomedTo = useRef<string | null>(null);
  const pick = (track: Track, frame: IndexedFrame | null) => {
    const id = frame ? frameId(track, frame) : null;
    setOwnSelected(id);
    onSelect?.(frame ? datumOf(track, frame) : null);
    zoomedTo.current = id;
    if (frame) {
      zoomTo(frame.frame.start, frame.frame.end);
    }
  };
  // A call the page selects, or the one it starts with, zooms in as a click does.
  useEffect(() => {
    if (selected && selectedId !== zoomedTo.current) {
      zoomedTo.current = selectedId;
      zoomTo(selected.frame.frame.start, selected.frame.frame.end);
    }
  }, [selected, selectedId, zoomTo]);
  // The overview walks every frame for these, so they change only with the tracks.
  const profiles = useMemo(() => tracks.map((track) => track.index.profile), [tracks]);
  const tasks = useMemo(
    () => tracks.flatMap((track) => track.long.map((frame) => ({ track: track.thread.id, frame }))),
    [tracks],
  );
  const toggle = (id: string) =>
    setFolded((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  return (
    <ChartLinkSource source={link.source}>
      <ChartCardOrBare
        card={named.card}
        end={
          <Text fz="xs" c="dimmed" style={{ fontVariantNumeric: "tabular-nums" }}>
            {formatElapsed(tracks.reduce((sum, track) => sum + track.index.cpu, 0))}
          </Text>
        }
        actions={() => [
          ...chartActions(),
          ...(zoomed ? [resetZoomAction(() => sync.setView(sync.full))] : []),
        ]}
      >
        <ProfileLegend profile={profile} colorBy={colorBy} only={anyNew ? "after" : undefined} />
        {selectedFrame && selectedTrack ? (
          <Breadcrumbs
            index={selectedTrack.index}
            selected={selectedFrame}
            onSelect={(frame) => pick(selectedTrack, frame)}
          />
        ) : null}
        <Group gap="var(--graffiti-section-gap)" wrap="nowrap" align="flex-start">
          <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
            <Overview
              title={title}
              profiles={profiles}
              profile={profile}
              tasks={tasks}
              end={end}
              threshold={threshold}
              onPick={(task) => {
                const track = tracks.find((each) => each.thread.id === task.track);
                if (track) {
                  pick(track, task.frame);
                }
              }}
            />
            <TimeAxis />
            <Stack gap={6}>
              {tracks.map((track) => {
                const open = !folded.has(track.thread.id);
                return (
                  <Stack key={track.thread.id} gap={2}>
                    {threaded ? (
                      <TrackHeader
                        track={track}
                        open={open}
                        onToggle={() => toggle(track.thread.id)}
                        onZoomToLongest={() => {
                          const longest = [...track.long].sort(
                            (a, b) => b.frame.end - b.frame.start - (a.frame.end - a.frame.start),
                          )[0];
                          if (longest) {
                            pick(track, longest);
                          }
                        }}
                      />
                    ) : null}
                    {open ? (
                      <FlameTrack
                        label={
                          threaded ? `${title}, ${track.thread.label}` : `${title}, flame chart`
                        }
                        summary={`${numberFormats(reader.region).count(track.index.frames.length, "call")} over ${formatElapsed(track.index.end)}, ${formatElapsed(track.index.cpu)} of it working.${track.long.length > 0 ? ` ${track.long.length} long ${track.long.length === 1 ? "task" : "tasks"} over ${formatElapsed(threshold)}.` : ""}${!threaded && hottest ? ` Most own time: ${hottest.fn}, ${formatElapsed(hottest.self)}.` : ""}`}
                        track={track}
                        full={full}
                        threshold={threshold}
                        rootBelow={rootBelow}
                        colorBy={colorBy}
                        heat={heat}
                        changes={changes?.get(track.thread.id) ?? null}
                        highlight={highlight}
                        selected={selected?.track === track ? selected.frame.index : null}
                        onPick={(frame) => pick(track, frame)}
                        zoomTo={zoomTo}
                        menuFor={menuFor}
                        chartActions={chartActions}
                      />
                    ) : null}
                  </Stack>
                );
              })}
            </Stack>
          </Stack>
          <Box w="14rem" style={{ flex: "none" }} visibleFrom="md">
            <HottestFunctions
              totals={totals}
              highlight={highlight}
              onHighlight={setHighlight}
              // The list is about functions, so the app's actions get each one's longest call.
              actions={(fn) => menuFor(fn, undefined, longestCall(tracks, fn))}
            />
          </Box>
        </Group>
      </ChartCardOrBare>
    </ChartLinkSource>
  );
}

/** One thread's frames on the shared time axis. */
function FlameTrack({
  label,
  summary,
  track,
  full,
  threshold,
  rootBelow,
  colorBy,
  heat,
  changes,
  highlight,
  selected,
  onPick,
  zoomTo,
  menuFor,
  chartActions,
}: {
  label: string;
  summary: string;
  track: Track;
  full: ChartInterval;
  threshold: number;
  rootBelow: boolean;
  colorBy: ProfileColorBy;
  heat: ReadonlyMap<string, number>;
  changes: ReadonlyMap<string, { change: number; only: boolean }> | null;
  highlight: string | null;
  selected: number | null;
  onPick: (frame: IndexedFrame | null) => void;
  zoomTo: (from: number, to: number) => void;
  menuFor: (fn: string, at?: TrackCall) => Array<Action>;
  chartActions: () => Array<Action>;
}): ReactElement {
  const { region } = useTimeClock();
  const sync = useScopedTimeView();
  const { index, thread } = track;
  const profile = index.profile;
  const changeOf = useCallback(
    (frame: IndexedFrame) => changes?.get(`${ALL_STACKS};${frame.key}`),
    [changes],
  );
  const paint = useCallback(
    (frame: IndexedFrame): FramePaint => {
      if (colorBy === "diff") {
        const changed = changeOf(frame);
        return {
          ...framePaint(profile, frame.frame.fn, "diff", changed?.change ?? 0),
          hatch: changed?.only ?? false,
        };
      }
      return framePaint(profile, frame.frame.fn, colorBy, heat.get(frame.frame.fn) ?? 0);
    },
    [profile, colorBy, changeOf, heat],
  );
  const height = index.rows.length * FRAME_ROW;
  const detail = useCallback((view: ChartView) => flameDetail(view.x, full), [full]);
  const long = useMemo(() => new Set(track.long.map((each) => each.index)), [track.long]);
  const layout = useCallback(
    (frame: ChartFrame) => [
      ...flameChartMarks({
        index,
        mergeBelow: mergeBelow(flameDetail(frame.view.x, full), full, frame.width),
        rootBelow,
        paint,
        highlight,
      }),
      ...longTaskMarks(track.long, threshold, rootBelow, height),
    ],
    [index, full, rootBelow, paint, highlight, track.long, threshold, height],
  );
  const frameLink = (frame: IndexedFrame): LinkedThing => ({
    kind: "frame",
    id: markId(SOURCE, thread.id, frame.index),
    label: frame.frame.fn,
    span: frame.frame.span ?? undefined,
    range: { from: frame.frame.start, to: frame.frame.end },
  });
  const tooltip = (frame: IndexedFrame): ChartTip => {
    const where = functionWhere(profile, frame.frame.fn);
    const total = frame.frame.end - frame.frame.start;
    const changed = colorBy === "diff" ? changeOf(frame) : undefined;
    return {
      label: frame.frame.fn,
      items: [
        ...(where ? [where] : []),
        { id: "total", label: "In all", value: formatElapsed(total) },
        { id: "self", label: "Its own", value: formatElapsed(frame.self) },
        ...(changed
          ? [
              {
                id: "change",
                label: changed.only ? "New since the previous run" : "Change from previous run",
                value: formatChange(changed.change, region),
                color: paintCss({ diff: changed.change }),
              },
            ]
          : []),
        ...(long.has(frame.index)
          ? [
              {
                id: "long",
                label: "Long task",
                value: `${formatElapsed(total - threshold)} over ${formatElapsed(threshold)}`,
                color: paintCss("error"),
              },
            ]
          : []),
      ],
    };
  };
  const navigate = (frame: IndexedFrame, direction: "left" | "right" | "up" | "down") => {
    const towardRoot = rootBelow ? "down" : "up";
    let next: number | undefined;
    if (direction === towardRoot) {
      next = frame.frame.parent ?? undefined;
    } else if (direction === "up" || direction === "down") {
      next = frame.children[0];
    } else {
      next = index.rows[frame.frame.depth]?.[frame.column + (direction === "left" ? -1 : 1)]?.index;
    }
    return next === undefined ? null : String(next);
  };
  const zoomToFrame = (frame: IndexedFrame) => zoomTo(frame.frame.start, frame.frame.end);
  return (
    <Chart<IndexedFrame>
      label={label}
      summary={summary}
      height={height}
      x={{ domain: full, spec: { type: "time", clock: "elapsed", origin: 0 }, zoom: true }}
      y={{ domain: [0, height], direction: "down" }}
      layout={layout}
      detail={detail}
      describe={(frame) =>
        `${describeFrame(index, frame)}${long.has(frame.index) ? " A long task." : ""}`
      }
      tooltip={tooltip}
      actions={(frame) => menuFor(frame.frame.fn, { track, frame })}
      chartActions={chartActions}
      link={frameLink}
      selected={selected === null ? null : String(selected)}
      // Clicking zooms into a frame; fading the rest would hide what it called.
      selectionFades={false}
      onSelect={onPick}
      navigate={navigate}
      reveal={(id) => {
        const frame = index.frames[Number(id)];
        if (frame) {
          zoomToFrame(frame);
        }
        return frame !== undefined;
      }}
      onFocusMark={(id) => {
        const frame = index.frames[Number(id)];
        if (frame && (frame.frame.start < sync.view.from || frame.frame.end > sync.view.to)) {
          zoomToFrame(frame);
        }
      }}
    />
  );
}

/**
 * How busy the threads were across the whole profile, with long tasks marked along the top. It
 * never zooms: the stretch the tracks show is lit, and dragging across it zooms them to another.
 */
function Overview({
  title,
  profiles,
  profile,
  tasks,
  end,
  threshold,
  onPick,
}: {
  title: string;
  profiles: ReadonlyArray<Profile>;
  profile: Profile;
  tasks: ReadonlyArray<OverviewTask>;
  end: number;
  threshold: number;
  onPick: (task: OverviewTask) => void;
}): ReactElement {
  const sync = useScopedTimeView();
  const colors = useMemo(
    () =>
      new Map<string, ChartColor>((profile.packages ?? []).map((each) => [each.id, each.color])),
    [profile.packages],
  );
  const activity = useMemo(() => profileActivity(profiles, 0, end, 240), [profiles, end]);
  const laid = useMemo(() => overviewMarks(activity, colors, tasks), [activity, colors, tasks]);
  const layout = useCallback(() => laid.marks, [laid]);
  const { view } = sync;
  const zoomed = isZoomed([view.from, view.to], [0, end]);
  return (
    <Chart<OverviewTask>
      label={`${title}, overview`}
      summary={`How busy the threads were over ${formatElapsed(end)}, by package${tasks.length > 0 ? `, with ${tasks.length} long ${tasks.length === 1 ? "task" : "tasks"} marked` : ""}. Drag across it to zoom the tracks.`}
      height={OVERVIEW_HEIGHT}
      x={{ domain: [0, end] }}
      y={{ domain: [0, laid.top] }}
      layout={layout}
      drag="region"
      onRegion={(region) => {
        if (!region || region.w <= 0) {
          return undefined;
        }
        sync.setView({ from: region.x, to: region.x + region.w });
        return `Zoomed to ${formatElapsed(region.x)} to ${formatElapsed(region.x + region.w)}`;
      }}
      describe={(task) =>
        `Long task, ${task.frame.frame.fn}, ${formatElapsed(task.frame.frame.end - task.frame.frame.start)} at ${formatElapsed(task.frame.frame.start)}`
      }
      tooltip={(task) => ({
        label: "Long task",
        items: [
          {
            id: "fn",
            label: task.frame.frame.fn,
            value: formatElapsed(task.frame.frame.end - task.frame.frame.start),
            color: paintCss("error"),
          },
          {
            id: "over",
            label: `Over ${formatElapsed(threshold)}`,
            value: formatElapsed(task.frame.frame.end - task.frame.frame.start - threshold),
          },
          { id: "at", label: "Starts at", value: formatElapsed(task.frame.frame.start) },
        ],
      })}
      selectionFades={false}
      onSelect={(task) => {
        if (task) {
          onPick(task);
        }
      }}
      actions={(task) => [
        zoomToAction(() => onPick(task)),
        copyAction("function name", task.frame.frame.fn),
      ]}
      chartActions={() => (zoomed ? [resetZoomAction(() => sync.setView(sync.full))] : [])}
      overlay={(ctx, transform, theme, cursor) => {
        // The stretch the tracks show stays clear; the rest dims under the panel's color.
        const a = transform.x(view.from);
        const b = transform.x(view.to);
        if (zoomed) {
          ctx.fillStyle = theme.paint("panel");
          ctx.globalAlpha = 0.6;
          ctx.fillRect(0, 0, Math.max(0, a), transform.height);
          ctx.fillRect(b, 0, Math.max(0, transform.width - b), transform.height);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = theme.paint("focus");
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(a) + 0.5, 0.5, Math.max(1, b - a - 1), transform.height - 1);
        }
        if (cursor !== null) {
          const at = Math.round(transform.x(cursor)) + 0.5;
          ctx.strokeStyle = theme.paint("cursor-line");
          ctx.globalAlpha = 0.7;
          ctx.beginPath();
          ctx.moveTo(at, 0);
          ctx.lineTo(at, transform.height);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }}
      style={{ borderRadius: "var(--graffiti-chart-radius)", background: paintCss("empty") }}
    />
  );
}

/** A thread's name over its track, with its long tasks counted; clicking folds the track. */
function TrackHeader({
  track,
  open,
  onToggle,
  onZoomToLongest,
}: {
  track: Track;
  open: boolean;
  onToggle: () => void;
  onZoomToLongest: () => void;
}): ReactElement {
  const Caret = open ? CaretDownIcon : CaretRightIcon;
  const actions = (): ReadonlyArray<Action> => [
    ...(track.long.length > 0 ? [zoomToAction(onZoomToLongest, "Zoom to the longest task")] : []),
    copyAction("thread name", track.thread.label),
    {
      group: "other",
      label: open ? "Collapse" : "Expand",
      icon: open ? CaretRightIcon : CaretDownIcon,
      onSelect: onToggle,
    },
  ];
  return (
    <ContextMenu actions={actions} label={track.thread.label}>
      <ChartButton
        onClick={onToggle}
        aria-expanded={open}
        style={{ display: "flex", alignItems: "center", gap: 6, paddingBlock: 2 }}
      >
        <Caret size={10} weight="bold" color={paintCss("axis")} />
        <Text fz="xs" fw={600}>
          {track.thread.label}
        </Text>
        <Text fz="xs" c="dimmed" style={{ fontVariantNumeric: "tabular-nums" }}>
          {formatElapsed(track.index.cpu)}
        </Text>
        {track.long.length > 0 ? (
          <Group gap={4} wrap="nowrap">
            <WarningIcon size={12} weight="fill" color={paintCss("error")} />
            <Text fz="xs" c="dimmed">
              {track.long.length} long {track.long.length === 1 ? "task" : "tasks"}
            </Text>
          </Group>
        ) : null}
      </ChartButton>
    </ContextMenu>
  );
}

/** The selected frame's stack, root first; each step selects that frame. */
function Breadcrumbs({
  index,
  selected,
  onSelect,
}: {
  index: ProfileIndex;
  selected: IndexedFrame;
  onSelect: (frame: IndexedFrame) => void;
}): ReactElement {
  const stack = callersOfFrame(index, selected).reverse().concat(selected);
  return (
    <Group gap={2} wrap="wrap" aria-label="Stack">
      {stack.map((frame, at) => (
        <Group key={frame.index} gap={2} wrap="nowrap">
          {at > 0 ? (
            <CaretRightIcon size={10} color="var(--graffiti-chart-axis)" aria-hidden />
          ) : null}
          <ChartButton
            onClick={() => onSelect(frame)}
            fz="xs"
            ff="monospace"
            fw={frame === selected ? 600 : 400}
            aria-current={frame === selected || undefined}
            {...(frame !== selected && { c: "dimmed" })}
          >
            {frame.frame.fn}
          </ChartButton>
        </Group>
      ))}
    </Group>
  );
}

/** The functions with the most own time; picking one lights its frames. */
function HottestFunctions({
  totals,
  highlight,
  onHighlight,
  actions,
}: {
  totals: ReadonlyArray<{ fn: string; self: number }>;
  highlight: string | null;
  onHighlight: (fn: string | null) => void;
  actions: (fn: string) => ReadonlyArray<Action>;
}): ReactElement {
  const top = useMemo(() => [...totals].sort((a, b) => b.self - a.self).slice(0, 8), [totals]);
  const most = top[0]?.self ?? 1;
  return (
    <Stack gap={4}>
      <Text fz="xs" fw={600} c="dimmed" style={{ userSelect: "none" }}>
        Hottest functions
      </Text>
      {top.map((each) => {
        const on = highlight === each.fn;
        const share = each.self / most;
        return (
          <ContextMenu key={each.fn} actions={() => actions(each.fn)} label={each.fn}>
            <ChartButton
              onClick={() => onHighlight(on ? null : each.fn)}
              aria-pressed={on}
              px="xs"
              py={4}
              style={{
                borderRadius: "var(--graffiti-chart-radius)",
                background: on ? "var(--graffiti-chart-hover)" : undefined,
              }}
            >
              <Stack gap={4}>
                <Group gap="xs" wrap="nowrap" justify="space-between">
                  <Text fz="xs" truncate ff="monospace">
                    {each.fn}
                  </Text>
                  <Text
                    fz="xs"
                    c="dimmed"
                    style={{ fontVariantNumeric: "tabular-nums", flex: "none" }}
                  >
                    {formatElapsed(each.self)}
                  </Text>
                </Group>
                <Box
                  h={3}
                  style={{
                    borderRadius: "var(--graffiti-chart-radius)",
                    background: paintCss({ heat: easedHeat(share) }),
                    width: `${share * 100}%`,
                  }}
                />
              </Stack>
            </ChartButton>
          </ContextMenu>
        );
      })}
    </Stack>
  );
}
