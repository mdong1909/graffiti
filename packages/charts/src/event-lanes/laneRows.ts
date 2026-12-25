import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { flattenChartTree } from "../core/internal/rows.ts";
import type { ChartColor } from "../core/paint.ts";

/** A person on the lanes: whose a lane is, or who answered a request or merged. */
export interface LanePerson {
  readonly name: string;
  readonly color?: ChartColor | undefined;
  /** Their photo; their initials on their color until it loads, or without one. */
  readonly image?: string | undefined;
}

/** Something that happened in a lane: a bar when it lasted, a point when it didn't. */
export interface LaneItem {
  readonly id: string;
  readonly start: number;
  /** Set for something that lasted; a point otherwise. */
  readonly end?: number | undefined;
  /** Its kind, a key of the lanes' `kinds`. */
  readonly kind: string;
  readonly label: string;
  /** Overrides the kind's color. */
  readonly color?: ChartColor | undefined;
  /** Striped, for waiting or paused time; the kind can say so for all of its items. */
  readonly hatched?: boolean | undefined;
  /** Drawn red, whatever the colors mean. */
  readonly error?: boolean | undefined;
  /** Drawn as this person's face, for a point. */
  readonly person?: LanePerson | undefined;
  /** The span it belongs to, so linked charts can show its log lines. */
  readonly span?: string | undefined;
  /** One more line for its tooltip. */
  readonly detail?: string | undefined;
}

/**
 * A model's mark at the start of a lane's label: which agent it is. An icon in a color, or an
 * app's own mark where it draws models with a component of its own.
 */
export type LaneModel =
  | { readonly label: string; readonly icon: Icon; readonly color: ChartColor }
  | { readonly label: string; readonly mark: ReactNode };

/** One source of events, drawn as a row (or more, when its bars overlap). */
export interface EventLane {
  readonly id: string;
  readonly label: string;
  /** A person drawn as their face (their photo, or their initials) at the start of the label. */
  readonly avatar?: LanePerson | undefined;
  readonly icon?: Icon | undefined;
  readonly model?: LaneModel | undefined;
  /** Whose it is, drawn as their face at the label's end. */
  readonly owner?: LanePerson | undefined;
  readonly color?: ChartColor | undefined;
  /** The section it sits in: a project, a team. */
  readonly section?: string | undefined;
  /** The parent lane's id: children sit indented under it, and it can fold them away. */
  readonly group?: string | undefined;
  /** A short fact at the label's end. */
  readonly meta?: string | undefined;
  /** Ids it touches in other charts, like the modules its agent changes. */
  readonly refs?: ReadonlyArray<string> | undefined;
  /**
   * Whether it waits on the viewer. Once any lane says either way, the menu offers Only lanes
   * waiting on you, and the facts and summary count them.
   */
  readonly needsYou?: boolean | undefined;
  /**
   * How many sources it stands for when it merges several into one row, like a project's agents
   * drawn together; its section's heading counts it that many times. One by default.
   */
  readonly count?: number | undefined;
  readonly items: ReadonlyArray<LaneItem>;
}

/** A heading over a set of lanes, which folds them away. */
export interface LaneSection {
  readonly id: string;
  readonly label: string;
  readonly icon: Icon;
  readonly color: ChartColor;
  /**
   * An app's own mark in place of the icon, 20 pixels wide, where the section is someone the app
   * draws with a component of its own: a team's mark, a person's avatar.
   */
  readonly mark?: ReactNode | undefined;
  /** What follows the label, before the count, kept apart from the name: its owner, a fact. */
  readonly end?: ReactNode | undefined;
}

/** How a kind of item draws, and what the legend calls it. */
export interface LaneKind {
  readonly label: string;
  readonly color: ChartColor;
  readonly icon: Icon;
  /** Stripes every bar of this kind. */
  readonly hatched?: boolean | undefined;
  /** How its points draw: a dot (the default), its icon on its color, or its icon in a ring. */
  readonly point?: "dot" | "icon" | "ring" | undefined;
  /** Its steps' labels in the monospace font, for commands. */
  readonly mono?: boolean | undefined;
  /** Counted in the facts over the lanes with this word: "12 merged". */
  readonly tally?: string | undefined;
}

/** A way to color items, offered under Color by beside Kind and Lane. */
export interface LaneColorMode {
  readonly value: string;
  readonly label: string;
  readonly icon: Icon;
  readonly color: (item: LaneItem, lane: EventLane) => ChartColor;
  /** Its legend; an entry naming a `kind` draws its swatch as that kind's marks (striped, or a point). */
  readonly legend?:
    | ReadonlyArray<{
        readonly label: string;
        readonly color: ChartColor;
        readonly kind?: string | undefined;
      }>
    | undefined;
}

/** How lanes are shown: their colors, grouping, hidden lanes, and folded groups. */
export interface LaneOptions {
  /** "kind", "lane", or a color mode's value. */
  readonly colorBy: string;
  readonly grouped: boolean;
  readonly hidden: ReadonlySet<string>;
  /** Folded sections and parent lanes. */
  readonly collapsed: ReadonlySet<string>;
  /** Only lanes waiting on the viewer, with the lanes over them. */
  readonly waitingOnly: boolean;
}

export const DEFAULT_LANE_OPTIONS: LaneOptions = {
  colorBy: "kind",
  grouped: true,
  hidden: new Set(),
  collapsed: new Set(),
  waitingOnly: false,
};

/** One step of a lasting item, like a turn's thinking, commands, and edits. */
export interface LaneStep {
  readonly kind: string;
  readonly label: string;
  readonly start: number;
  readonly end: number;
  readonly failed?: boolean | undefined;
}

/** A lasting item's steps, shown under its lane while it's selected; null for none. */
export type LaneDetail = (
  item: LaneItem,
  lane: EventLane,
) => ReadonlyArray<LaneStep> | null | undefined;

/** The selected item whose steps show under its lane. */
export interface LaneOpen {
  readonly lane: EventLane;
  readonly item: LaneItem;
  readonly steps: ReadonlyArray<LaneStep>;
}

/** How many rows an item's steps take under its lane. */
export const STEP_ROWS = 2;

/** One row of the chart, as tall as the rows' height. */
export type LaneRow =
  | {
      readonly kind: "section";
      readonly key: string;
      readonly section: LaneSection;
      readonly count: number;
    }
  | {
      readonly kind: "lane";
      readonly key: string;
      readonly lane: EventLane;
      /** The lane's place among every lane, for its color under Color by lane. */
      readonly index: number;
      readonly depth: number;
      /** Which of the lane's rows this is, and how many it has. */
      readonly slot: number;
      readonly slots: number;
      /** Each bar's row within the lane. */
      readonly slotOf: ReadonlyMap<string, number>;
      readonly parent: boolean;
    }
  | {
      readonly kind: "detail";
      readonly key: string;
      readonly lane: EventLane;
      readonly item: LaneItem;
      readonly steps: ReadonlyArray<LaneStep>;
      /** Which of the steps' rows this is. */
      readonly line: number;
    };

/** Which of a lane's rows each bar sits in, and how many rows it needs. */
export interface LaneSlots {
  readonly slotOf: ReadonlyMap<string, number>;
  readonly slots: number;
}

/** Bars that overlap stacked into rows, each in the first row free when it starts; points stay in the first. */
export function laneSlots(lane: EventLane): LaneSlots {
  const slotOf = new Map<string, number>();
  const ends: Array<number> = [];
  for (const item of [...lane.items].sort((a, b) => a.start - b.start)) {
    if (item.end === undefined) {
      slotOf.set(item.id, 0);
      continue;
    }
    const free = ends.findIndex((end) => end <= item.start);
    const slot = free === -1 ? ends.length : free;
    ends[slot] = item.end;
    slotOf.set(item.id, slot);
  }
  return { slotOf, slots: Math.max(1, ends.length) };
}

/**
 * The chart's rows, top to bottom: each section's heading and then its lanes, each parent with its
 * children under it however deep, each lane as many rows as its bars need, and a selected item's
 * steps under its lane. A child sits under its parent even when it names another section, and a
 * lane whose parent is left out or missing is a top-level lane in its own section. Hidden lanes,
 * lanes `keep` turns down, lanes not waiting on the viewer under `waitingOnly`, and the lanes inside
 * folded sections and parents are left out. Each lane's color index is its place among all of
 * `lanes`, so leaving some out never recolors the rest.
 */
export function laneRows(
  lanes: ReadonlyArray<EventLane>,
  sections: ReadonlyArray<LaneSection>,
  options: LaneOptions,
  open: LaneOpen | null,
  keep?: (lane: EventLane) => boolean,
): Array<LaneRow> {
  const order = new Map(lanes.map((lane, index) => [lane.id, index]));
  const waiting = options.waitingOnly ? waitingLanes(lanes) : null;
  const shown = lanes.filter(
    (lane) =>
      !options.hidden.has(lane.id) &&
      (keep?.(lane) ?? true) &&
      (waiting === null || waiting.has(lane.id)),
  );
  const shownIds = new Set(shown.map((lane) => lane.id));
  const children = new Map<string, Array<EventLane>>();
  const roots: Array<EventLane> = [];
  for (const lane of shown) {
    if (options.grouped && lane.group !== undefined && shownIds.has(lane.group)) {
      const siblings = children.get(lane.group);
      if (siblings) {
        siblings.push(lane);
      } else {
        children.set(lane.group, [lane]);
      }
    } else {
      roots.push(lane);
    }
  }
  const kids = (lane: EventLane) => children.get(lane.id) ?? [];
  const rows: Array<LaneRow> = [];
  const pushTree = (tops: ReadonlyArray<EventLane>) => {
    for (const { node: lane, depth, hasChildren } of flattenChartTree(
      tops,
      kids,
      (each) => each.id,
      options.collapsed,
    )) {
      const { slotOf, slots } = laneSlots(lane);
      const index = order.get(lane.id) ?? 0;
      for (let slot = 0; slot < slots; slot += 1) {
        rows.push({
          kind: "lane",
          key: `${lane.id}:${slot}`,
          lane,
          index,
          depth,
          slot,
          slots,
          slotOf,
          parent: hasChildren,
        });
      }
      if (open?.lane.id === lane.id) {
        for (let line = 0; line < STEP_ROWS; line += 1) {
          rows.push({
            kind: "detail",
            key: `${lane.id}:detail:${line}`,
            lane,
            item: open.item,
            steps: open.steps,
            line,
          });
        }
      }
    }
  };
  if (!options.grouped || sections.length === 0) {
    pushTree(roots);
    return rows;
  }
  const size = (lane: EventLane): number =>
    kids(lane).reduce((sum, kid) => sum + size(kid), lane.count ?? 1);
  const known = new Set(sections.map((section) => section.id));
  for (const section of sections) {
    const tops = roots.filter((lane) => lane.section === section.id);
    if (tops.length === 0) {
      continue;
    }
    const count = tops.reduce((sum, lane) => sum + size(lane), 0);
    rows.push({ kind: "section", key: `section:${section.id}`, section, count });
    if (!options.collapsed.has(section.id)) {
      pushTree(tops);
    }
  }
  pushTree(roots.filter((lane) => lane.section === undefined || !known.has(lane.section)));
  return rows;
}

/** The lanes waiting on the viewer, and every lane over one of them. */
export function waitingLanes(lanes: ReadonlyArray<EventLane>): Set<string> {
  const byId = new Map(lanes.map((lane) => [lane.id, lane]));
  const waiting = new Set<string>();
  for (const lane of lanes) {
    for (
      let at: EventLane | undefined = lane.needsYou === true ? lane : undefined;
      at && !waiting.has(at.id);
      at = at.group === undefined ? undefined : byId.get(at.group)
    ) {
      waiting.add(at.id);
    }
  }
  return waiting;
}

/** Whether a lane touches what another chart points at: the module, or one inside the folder. */
export function touches(lane: EventLane, id: string): boolean {
  return lane.refs?.some((ref) => ref === id || ref.startsWith(`${id}/`)) ?? false;
}

/**
 * The item the arrow keys move to from `from`: the next or previous in its lane for left and
 * right, and for up and down, the nearest in time in the next lane above or below that has any.
 */
export function stepItem(
  rows: ReadonlyArray<LaneRow>,
  from: { readonly item: LaneItem; readonly lane: EventLane },
  direction: "left" | "right" | "up" | "down",
): LaneItem | null {
  if (direction === "left" || direction === "right") {
    const items = [...from.lane.items].sort((a, b) => a.start - b.start);
    const at = items.findIndex((item) => item.id === from.item.id);
    return items[at + (direction === "right" ? 1 : -1)] ?? null;
  }
  const order: Array<EventLane> = [];
  for (const row of rows) {
    if (row.kind === "lane" && row.slot === 0) {
      order.push(row.lane);
    }
  }
  const at = order.findIndex((lane) => lane.id === from.lane.id);
  const step = direction === "down" ? 1 : -1;
  for (let next = at + step; next >= 0 && next < order.length; next += step) {
    const lane = order[next];
    if (lane && lane.items.length > 0) {
      let best: LaneItem | null = null;
      for (const item of lane.items) {
        if (
          !best ||
          Math.abs(item.start - from.item.start) < Math.abs(best.start - from.item.start)
        ) {
          best = item;
        }
      }
      return best;
    }
  }
  return null;
}
