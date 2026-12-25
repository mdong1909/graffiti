import { createContext, useContext, useId, useMemo, useState, useSyncExternalStore } from "react";
import type { ReactElement, ReactNode } from "react";

import { markId } from "./internal/markId.ts";
import { createChartStore } from "./internal/store.ts";
import type { ChartStore } from "./internal/store.ts";
import type { TimeRange } from "./time.tsx";

/** What kind of thing a chart points at, so another chart knows whether it can match it. */
export type LinkedKind =
  | "span"
  | "log"
  | "event"
  | "frame"
  | "job"
  | "turn"
  | "node"
  | "cell"
  | "file"
  | "time";

/**
 * Something a chart points at, in terms every other chart can match. A moment or a stretch of time
 * is a `timeLink`, which matches every other time it meets whatever chart drew it.
 */
export interface LinkedThing {
  readonly kind: LinkedKind;
  readonly id: string;
  readonly label: string;
  /** The span it belongs to, for log lines and frames. */
  readonly span?: string | undefined;
  /** When it happened, on the wall clock. */
  readonly at?: number | undefined;
  readonly range?: TimeRange | undefined;
  readonly service?: string | undefined;
  /** Ids it touches in other charts: the files an agent changes, the agents changing a file. */
  readonly refs?: ReadonlyArray<string> | undefined;
}

/** The hover and selection charts share. */
export interface ChartLinkValue {
  readonly hovered: LinkedThing | null;
  readonly selected: LinkedThing | null;
  hover(thing: LinkedThing | null): void;
  select(thing: LinkedThing | null): void;
  /** Where this component's picks come from: hand it to a `ChartLinkSource` to share it. */
  readonly source: string;
  /** Whether a pick came from this component, or from inside the same `ChartLinkSource`. */
  fromHere(pick: LinkedThing | null): boolean;
}

/** What the charts in a `ChartLink` hover and select. */
export interface ChartLinkState {
  readonly hovered: LinkedThing | null;
  readonly selected: LinkedThing | null;
}

/**
 * The shared hover and selection as a store, so a chart lights what matches without the whole
 * group rendering on every hover; a chart renders only when what it lights changes.
 */
export type ChartLinkStore = ChartStore<ChartLinkState>;

const NOTHING_LINKED: ChartLinkState = { hovered: null, selected: null };

const ChartLinkContext = createContext<ChartLinkStore | null>(null);
const ChartLinkSourceContext = createContext<string | null>(null);

function useOwnLinkStore(): ChartLinkStore {
  const [store] = useState(() => createChartStore(NOTHING_LINKED));
  return store;
}

/**
 * Charts inside share what's hovered and selected: picking a span lights its log lines, its
 * profile, and the deploy before it. Each chart works alone without one.
 */
export function ChartLink({ children }: { children: ReactNode }): ReactElement {
  const store = useOwnLinkStore();
  return <ChartLinkContext.Provider value={store}>{children}</ChartLinkContext.Provider>;
}

/** The shared hover and selection as a store, or a chart's own when it stands alone. */
export function useChartLinkStore(): ChartLinkStore {
  const shared = useContext(ChartLinkContext);
  const own = useOwnLinkStore();
  return shared ?? own;
}

/**
 * Makes everything inside one source of picks: a chart made of several `Chart`s, or of charts and
 * controls that pick, tells its own picks from the others' with `fromHere`, while its charts still
 * light each other's. Pass the `source` of the `useChartLink` in the component that renders it, so
 * its own picks count too; without one, it makes a source of its own.
 */
export function ChartLinkSource({
  source,
  children,
}: {
  source?: string | undefined;
  children: ReactNode;
}): ReactElement {
  const own = useId();
  return (
    <ChartLinkSourceContext.Provider value={source ?? own}>
      {children}
    </ChartLinkSourceContext.Provider>
  );
}

/**
 * Who's picking: a chart or control's own id, which doesn't light its own pick again, and its
 * source, the nearest `ChartLinkSource` around it or itself.
 */
export interface LinkPicker {
  readonly picker: string;
  readonly source: string;
}

/** Who picked each thing in a link's state, kept beside it so a primitive's thing can't claim one. */
const pickers = new WeakMap<LinkedThing, LinkPicker>();

/** This chart or control's picker id and its source, the nearest `ChartLinkSource` or itself. */
export function useLinkPicker(): LinkPicker {
  const picker = useId();
  const source = useContext(ChartLinkSourceContext) ?? picker;
  return useMemo(() => ({ picker, source }), [picker, source]);
}

/** `thing` as `who` picks it, to put in a link's state, or nothing. */
export function linkPick(thing: LinkedThing | null, who: LinkPicker): LinkedThing | null {
  if (!thing) {
    return null;
  }
  const pick = { ...thing };
  pickers.set(pick, who);
  return pick;
}

/** Who picked something in a link's state. */
export function linkPicker(pick: LinkedThing): LinkPicker | undefined {
  return pickers.get(pick);
}

/**
 * The shared hover and selection, or a chart's own when it stands alone. It renders again on each
 * linked hover; a chart reads the store through `Chart`'s `link` instead.
 */
export function useChartLink(): ChartLinkValue {
  const store = useChartLinkStore();
  const who = useLinkPicker();
  const { hovered, selected } = useSyncExternalStore(store.subscribe, store.get, store.get);
  return useMemo(
    () => ({
      hovered,
      selected,
      hover: (thing) => store.set({ ...store.get(), hovered: linkPick(thing, who) }),
      select: (thing) => store.set({ ...store.get(), selected: linkPick(thing, who) }),
      source: who.source,
      fromHere: (pick) => pick !== null && pickers.get(pick)?.source === who.source,
    }),
    [store, who, hovered, selected],
  );
}

/** Whether the chart sits inside a `ChartLink`, so it offers to show things in the others. */
export function useLinked(): boolean {
  return useContext(ChartLinkContext) !== null;
}

/**
 * A moment (`at`) or a stretch of time (`{ from, to }`, `to` excluded) to link, matching every other
 * time it meets: a minute's column lights the samples in it, and a week the minutes in it.
 */
export function timeLink(label: string, when: number | TimeRange): LinkedThing {
  const range = typeof when === "number" ? { from: when, to: when } : when;
  return { kind: "time", id: markId("time", range.from, range.to), label, at: range.from, range };
}

/** The stretch a time link covers, or none for anything else. */
function linkedTime(thing: LinkedThing): TimeRange | null {
  if (thing.kind !== "time") {
    return null;
  }
  return thing.range ?? (thing.at === undefined ? null : { from: thing.at, to: thing.at });
}

/** Whether two stretches of time meet, `to` excluded; a moment meets the stretch holding it. */
function timesMeet(a: TimeRange, b: TimeRange): boolean {
  if (a.from === a.to && b.from === b.to) {
    return a.from === b.from;
  }
  if (a.from === a.to) {
    return b.from <= a.from && a.from < b.to;
  }
  if (b.from === b.to) {
    return a.from <= b.from && b.from < a.to;
  }
  return a.from < b.to && b.from < a.to;
}

/** Whether two things are the same, meet in time, or one names the other in its `refs` or as its span. */
export function linksTo(thing: LinkedThing, other: LinkedThing): boolean {
  if (thing.id === other.id && thing.kind === other.kind) {
    return true;
  }
  const time = linkedTime(thing);
  const otherTime = linkedTime(other);
  if (time && otherTime) {
    return timesMeet(time, otherTime);
  }
  return (
    thing.refs?.includes(other.id) === true ||
    other.refs?.includes(thing.id) === true ||
    (thing.span !== undefined && thing.span === other.id) ||
    (other.span !== undefined && other.span === thing.id)
  );
}

/** Mark ids by what their `LinkedThing`s are and name, so a linked hover finds only what it lights. */
interface LinkIndex {
  /** By kind and id. */
  readonly same: Map<string, Array<string>>;
  /** By id, whatever the kind. */
  readonly byId: Map<string, Array<string>>;
  /** By each id in their `refs`. */
  readonly byRef: Map<string, Array<string>>;
  /** By their span. */
  readonly bySpan: Map<string, Array<string>>;
  /** Time links by where they start, and the longest one, to find those a time meets. */
  readonly times: Array<{ readonly id: string; readonly range: TimeRange }>;
  longest: number;
}

function file(map: Map<string, Array<string>>, key: string, id: string): void {
  const known = map.get(key);
  if (known) {
    known.push(id);
  } else {
    map.set(key, [id]);
  }
}

/** Indexes marks by what they link to, once per layout. */
export function linkIndex(
  marks: Iterable<{ readonly id: string; readonly thing: LinkedThing }>,
): LinkIndex {
  const index: LinkIndex = {
    same: new Map(),
    byId: new Map(),
    byRef: new Map(),
    bySpan: new Map(),
    times: [],
    longest: 0,
  };
  for (const { id, thing } of marks) {
    const range = linkedTime(thing);
    if (range) {
      index.times.push({ id, range });
      index.longest = Math.max(index.longest, range.to - range.from);
    }
    file(index.same, `${thing.kind}:${thing.id}`, id);
    file(index.byId, thing.id, id);
    for (const ref of thing.refs ?? []) {
      file(index.byRef, ref, id);
    }
    if (thing.span !== undefined) {
      file(index.bySpan, thing.span, id);
    }
  }
  index.times.sort((a, b) => a.range.from - b.range.from);
  return index;
}

/** Adds the ids of the indexed time links that meet `range`. */
function timesMeeting(index: LinkIndex, range: TimeRange, into: Set<string>): void {
  const { times } = index;
  // The first link starting after the range, then back over every one that could still reach it.
  let low = 0;
  let high = times.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if ((times[middle]?.range.from ?? 0) <= range.to) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  for (let at = low - 1; at >= 0; at--) {
    const each = times[at];
    if (!each || each.range.from < range.from - index.longest) {
      break;
    }
    if (timesMeet(each.range, range)) {
      into.add(each.id);
    }
  }
}

/** Adds to `into` the ids of every indexed mark that `linksTo` matches with `other`. */
export function linkedMarks(index: LinkIndex, other: LinkedThing, into: Set<string>): void {
  const add = (ids: ReadonlyArray<string> | undefined) => {
    for (const id of ids ?? []) {
      into.add(id);
    }
  };
  add(index.same.get(`${other.kind}:${other.id}`));
  add(index.byRef.get(other.id));
  add(index.bySpan.get(other.id));
  for (const ref of other.refs ?? []) {
    add(index.byId.get(ref));
  }
  if (other.span !== undefined) {
    add(index.byId.get(other.span));
  }
  const time = linkedTime(other);
  if (time) {
    timesMeeting(index, time, into);
  }
}
