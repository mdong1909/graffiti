import type { ChartTooltipItem } from "../ChartTooltip.tsx";
import { easedHeat, inkOn, paintCss } from "../core/paint.ts";
import type { ChartColor, ChartPaint } from "../core/paint.ts";
import { valueExtent } from "../internal/scale.ts";

/**
 * One call in a CPU profile: a function running from `start` to `end` (milliseconds from the
 * profile's start), `depth` calls down, under the frame at index `parent`.
 */
export interface ProfileFrame {
  readonly fn: string;
  readonly start: number;
  readonly end: number;
  readonly depth: number;
  /** Its caller's index in the profile's frames; null for a root. */
  readonly parent: number | null;
  /** The trace span its time belongs to, so a span picked in a linked trace lights it. */
  readonly span?: string | null | undefined;
  /** The id of the thread a root frame ran on, in the profile's `threads`; its callees run there too. */
  readonly thread?: string | undefined;
}

/** What a profile knows about a function, by its name. */
export interface ProfileFunction {
  /** Where it's defined, "events.ts:1402"; left out for native code. */
  readonly file?: string | undefined;
  /** The id of its package in the profile's `packages`, for Color by package. */
  readonly package?: string | undefined;
  /** It threw: drawn red whatever the colors mean. */
  readonly error?: boolean | undefined;
  /** Time spent waiting, not working: left out of merged stacks and totals. */
  readonly idle?: boolean | undefined;
}

/** A package functions belong to, with the color its frames take when colored by package. */
export interface ProfilePackage {
  readonly id: string;
  readonly label: string;
  readonly color: ChartColor;
}

/** A thread a profile's frames ran on: a page's main thread, a worker. */
export interface ProfileThread {
  readonly id: string;
  readonly label: string;
  /** The thread whose tasks block input, like a page's main thread: its long tasks are marked. */
  readonly main?: boolean | undefined;
}

/**
 * A CPU profile: every call in it, and what's known about its functions and packages. A profile
 * of several threads lists them in `threads`, in the order the flame chart draws their tracks.
 */
export interface Profile {
  readonly frames: ReadonlyArray<ProfileFrame>;
  readonly functions?: Readonly<Record<string, ProfileFunction>> | undefined;
  readonly packages?: ReadonlyArray<ProfilePackage> | undefined;
  readonly threads?: ReadonlyArray<ProfileThread> | undefined;
}

/** A frame with what the charts read from it: its stack's key, its own time, and its row. */
export interface IndexedFrame {
  readonly index: number;
  readonly frame: ProfileFrame;
  /** Its stack, root first, from `stackKey`: the same for every call down the same path. */
  readonly key: string;
  readonly children: ReadonlyArray<number>;
  /** Its time less its children's. */
  readonly self: number;
  /** Its place in its depth's row, in time order. */
  readonly column: number;
}

/** A profile's frames, indexed once for drawing, walking, and totals. */
export interface ProfileIndex {
  readonly profile: Profile;
  readonly frames: ReadonlyArray<IndexedFrame>;
  /** The frames at each depth, in time order. */
  readonly rows: ReadonlyArray<ReadonlyArray<IndexedFrame>>;
  /** When the last frame ends. */
  readonly end: number;
  /** Time working: the roots' time, idle left out. */
  readonly cpu: number;
}

const indexes = new WeakMap<Profile, ProfileIndex>();

/** Indexes a profile, once: the three profile charts given the same profile share it. */
export function indexProfile(profile: Profile): ProfileIndex {
  const known = indexes.get(profile);
  if (known) {
    return known;
  }
  const { frames } = profile;
  const children: Array<Array<number>> = frames.map(() => []);
  frames.forEach((frame, index) => {
    if (frame.parent !== null) {
      children[frame.parent]?.push(index);
    }
  });
  // Frames name their parent and children by index into `frames`.
  const frameAt = (at: number): ProfileFrame =>
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- parents and children are indexes into frames
    frames[at];
  const keys: Array<string> = [];
  const keyOf = (index: number): string => {
    const known = keys[index];
    if (known !== undefined) {
      return known;
    }
    const frame = frameAt(index);
    const key = stackKey(frame.parent === null ? null : keyOf(frame.parent), frame.fn);
    keys[index] = key;
    return key;
  };
  const byDepth: Array<Array<number>> = [];
  frames.forEach((frame, index) => (byDepth[frame.depth] ??= []).push(index));
  const columns: Array<number> = [];
  for (const row of byDepth) {
    row.sort((a, b) => frameAt(a).start - frameAt(b).start);
    row.forEach((index, column) => (columns[index] = column));
  }
  const indexed: Array<IndexedFrame> = frames.map((frame, index) => {
    const kids = children[index] ?? [];
    const childTime = kids.reduce((sum, kid) => {
      const child = frameAt(kid);
      return sum + child.end - child.start;
    }, 0);
    return {
      index,
      frame,
      key: keyOf(index),
      children: kids,
      self: frame.end - frame.start - childTime,
      column: columns[index] ?? 0,
    };
  });
  let end = 0;
  let cpu = 0;
  for (const frame of frames) {
    end = Math.max(end, frame.end);
    if (frame.parent === null && !profile.functions?.[frame.fn]?.idle) {
      cpu += frame.end - frame.start;
    }
  }
  const index: ProfileIndex = {
    profile,
    frames: indexed,
    rows: byDepth.map((row) => row.map((at) => indexed[at]).filter((frame) => frame !== undefined)),
    end,
    cpu,
  };
  indexes.set(profile, index);
  return index;
}

/** A frame's callers, nearest first. */
export function callersOfFrame(index: ProfileIndex, frame: IndexedFrame): Array<IndexedFrame> {
  const list: Array<IndexedFrame> = [];
  for (let up = frame.frame.parent; up !== null;) {
    const caller = index.frames[up];
    if (!caller) {
      break;
    }
    list.push(caller);
    up = caller.frame.parent;
  }
  return list;
}

/** A function's own time, and its time with what it called, counting a recursive call once. */
export interface FunctionTotal {
  readonly fn: string;
  readonly self: number;
  readonly total: number;
}

/** Each working function's totals, idle left out. */
export function functionTotals(index: ProfileIndex): Array<FunctionTotal> {
  const totals = new Map<string, { self: number; total: number }>();
  const functions = index.profile.functions;
  for (const frame of index.frames) {
    const fn = frame.frame.fn;
    if (functions?.[fn]?.idle) {
      continue;
    }
    const entry = totals.get(fn) ?? { self: 0, total: 0 };
    entry.self += frame.self;
    if (!callersOfFrame(index, frame).some((up) => up.frame.fn === fn)) {
      entry.total += frame.frame.end - frame.frame.start;
    }
    totals.set(fn, entry);
  }
  return [...totals].map(([fn, entry]) => ({ fn, ...entry }));
}

/** How hot each function is, 0 to 1: its own time against the hottest's, eased so mid values show. */
export function heatByFunction(totals: ReadonlyArray<FunctionTotal>): Map<string, number> {
  const most = Math.max(valueExtent(totals, (each) => each.self)[1], 1e-9);
  return new Map(totals.map((each) => [each.fn, easedHeat(each.self / most)]));
}

/** Stacks merged: every call down the same path added up, as a flame graph draws them. */
export interface FlameNode {
  /** Its stack's key (`stackKey`): the path of calls down to it, which no other node shares. */
  readonly id: string;
  readonly fn: string;
  readonly total: number;
  readonly self: number;
  readonly children: ReadonlyArray<FlameNode>;
  readonly parent: FlameNode | null;
  readonly depth: number;
  /** The trace span every call merged here belongs to, or null when they differ or have none. */
  readonly span: string | null;
}

interface BuildingNode {
  id: string;
  fn: string;
  total: number;
  self: number;
  children: Array<BuildingNode>;
  parent: BuildingNode | null;
  depth: number;
  span: string | null;
  // Whether any time has been added, so the first call's span is taken as it is.
  timed: boolean;
}

/**
 * A stack's key: its caller's key and its function, joined by ";" with any ";" or backslash in the
 * function's name escaped, so `a;b` called from `x` never meets `b` called from `a` from `x`. Keys
 * grow one call at a time as stacks are walked, and read as the stack does for ordinary names.
 */
export function stackKey(caller: string | null, fn: string): string {
  const own = fn.replaceAll("\\", String.raw`\\`).replaceAll(";", String.raw`\;`);
  return caller === null ? own : `${caller};${own}`;
}

/** The name the merged root takes, standing for every stack. */
export const ALL_STACKS = "all";

function node(fn: string, parent: BuildingNode | null): BuildingNode {
  return {
    id: stackKey(parent ? parent.id : null, fn),
    fn,
    total: 0,
    self: 0,
    children: [],
    parent,
    depth: parent ? parent.depth + 1 : 0,
    span: null,
    timed: false,
  };
}

function childNode(parent: BuildingNode, fn: string): BuildingNode {
  let child = parent.children.find((each) => each.fn === fn);
  if (!child) {
    child = node(fn, parent);
    parent.children.push(child);
  }
  return child;
}

function addTime(at: BuildingNode, ms: number, span: string | null | undefined): void {
  at.total += ms;
  const next = span ?? null;
  at.span = !at.timed || at.span === next ? next : null;
  at.timed = true;
}

function settle(root: BuildingNode): FlameNode {
  root.self = root.total - root.children.reduce((sum, child) => sum + child.total, 0);
  root.children.forEach(settle);
  return root;
}

/** The profile's stacks merged into one tree under `ALL_STACKS`, idle left out. */
export function mergeStacks(index: ProfileIndex): FlameNode {
  const root = node(ALL_STACKS, null);
  root.span = null;
  const nodes = new Map<number, BuildingNode>();
  const functions = index.profile.functions;
  for (const { frame, index: at } of index.frames) {
    if (functions?.[frame.fn]?.idle) {
      continue;
    }
    const parent = frame.parent === null ? root : nodes.get(frame.parent);
    if (!parent) {
      continue;
    }
    const merged = childNode(parent, frame.fn);
    addTime(merged, frame.end - frame.start, frame.span);
    nodes.set(at, merged);
    if (frame.parent === null) {
      root.total += frame.end - frame.start;
    }
  }
  return settle(root);
}

/** The outermost calls of `fn`: none of their callers is `fn` too. */
function outermost(index: ProfileIndex, fn: string): Array<IndexedFrame> {
  return index.frames.filter(
    (frame) =>
      frame.frame.fn === fn && !callersOfFrame(index, frame).some((up) => up.frame.fn === fn),
  );
}

/** What `fn` called, every call of it merged, with `fn` at the root. */
export function calleesOf(index: ProfileIndex, fn: string): FlameNode {
  const root = node(fn, null);
  const add = (frame: IndexedFrame, into: BuildingNode) => {
    for (const child of frame.children) {
      const kid = index.frames[child];
      if (kid) {
        const at = childNode(into, kid.frame.fn);
        addTime(at, kid.frame.end - kid.frame.start, kid.frame.span);
        add(kid, at);
      }
    }
  };
  for (const frame of outermost(index, fn)) {
    addTime(root, frame.frame.end - frame.frame.start, frame.frame.span);
    add(frame, root);
  }
  return settle(root);
}

/** Who called `fn`, every path up to a root merged, with `fn` at the root. */
export function callersOf(index: ProfileIndex, fn: string): FlameNode {
  const root = node(fn, null);
  for (const frame of outermost(index, fn)) {
    const ms = frame.frame.end - frame.frame.start;
    addTime(root, ms, frame.frame.span);
    let at = root;
    for (const up of callersOfFrame(index, frame)) {
      at = childNode(at, up.frame.fn);
      addTime(at, ms, up.frame.span);
    }
  }
  return settle(root);
}

/** Every node in a tree, by its id. */
export function nodesByKey(root: FlameNode): Map<string, FlameNode> {
  const map = new Map<string, FlameNode>();
  const walk = (each: FlameNode) => {
    map.set(each.id, each);
    each.children.forEach(walk);
  };
  walk(root);
  return map;
}

/** How much something changed between runs, -1 (gone) to 1 (new), as a share of the larger. */
export function changeBetween(now: number, before: number | undefined): number {
  if (before === undefined) {
    return 1;
  }
  return (now - before) / Math.max(now, before, 1e-9);
}

/** What a frame's color means: its function's own time, its package, or how it changed. */
export type ProfileColorBy = "heat" | "package" | "diff";

/** A frame's fill and the ink for its label. */
export interface FramePaint {
  readonly fill: ChartPaint;
  readonly ink: ChartPaint;
  /** Striped: a stack only one of two compared runs has. */
  readonly hatch?: boolean | undefined;
}

/**
 * A frame's paint: red when its function throws, else by what the colors mean, where `amount` is
 * its heat (0 to 1) or its change (-1 to 1). Its label takes the ink that reads on the fill.
 */
export function framePaint(
  profile: Profile,
  fn: string,
  colorBy: ProfileColorBy,
  amount: number,
): FramePaint {
  const about = profile.functions?.[fn];
  const fill: ChartPaint = about?.error
    ? "error"
    : colorBy === "package"
      ? {
          color: profile.packages?.find((each) => each.id === about?.package)?.color ?? "gray",
          part: "fill",
        }
      : colorBy === "heat"
        ? { heat: amount }
        : { diff: amount };
  return { fill, ink: inkOn(fill) };
}

/** The ways a profile can be colored: package needs packages, and change needs a previous run. */
export function colorByChoices(
  profile: Profile,
  hasPrevious: boolean,
): ReadonlyArray<ProfileColorBy> {
  return [
    "heat",
    ...((profile.packages?.length ?? 0) > 0 ? (["package"] as const) : []),
    ...(hasPrevious ? (["diff"] as const) : []),
  ];
}

/**
 * A tooltip's line saying where a function lives: its file, or its package for native code,
 * beside its package's color. Null when the profile knows neither.
 */
export function functionWhere(profile: Profile, fn: string): ChartTooltipItem | null {
  const about = profile.functions?.[fn];
  const pack = profile.packages?.find((each) => each.id === about?.package);
  const where = about?.file ?? pack?.label;
  return where
    ? { id: "where", label: where, color: paintCss({ color: pack?.color ?? "gray" }) }
    : null;
}
