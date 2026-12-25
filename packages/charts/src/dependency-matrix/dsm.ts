import { markId } from "../core/internal/markId.ts";
import { logHeat } from "../core/paint.ts";
import type { ChartInterval } from "../internal/scale.ts";

/** A module in the matrix: its id (a path), its name, and the folder it's grouped under. */
export interface DsmModule {
  readonly id: string;
  readonly label: string;
  /** The folder it sits in, which groups it with its neighbors. */
  readonly group: string;
}

/** One module depending on another, `count` times: its imports of it, or its calls into it. */
export interface DsmDependency {
  readonly from: string;
  readonly to: string;
  readonly count: number;
}

/** How rows and columns are ordered: by name, or by layers, what everything depends on first. */
export type DsmOrder = "name" | "layers";

/**
 * A row of the matrix, and the column in the same place: a folder's heading (its one row when
 * it's collapsed) or one of its modules.
 */
export interface DsmSlot {
  readonly kind: "group" | "module";
  readonly group: string;
  /** The item the slot draws, or null for an open folder's heading, which has no cells. */
  readonly item: number | null;
}

/** What a row and its column stand for: one module, or a collapsed folder's modules together. */
export interface DsmItem {
  readonly id: string;
  readonly label: string;
  readonly group: string;
  readonly kind: "module" | "group";
  readonly members: ReadonlyArray<string>;
  /** Its row, and its column, among the slots. */
  readonly slot: number;
}

/** The dependencies of one row's item on one column's item, added up. */
export interface DsmCell {
  readonly row: number;
  readonly column: number;
  readonly count: number;
  /** Some of them are part of a cycle between modules. */
  readonly cycle: boolean;
  /** Ordered by layers, the column comes after the row: the row depends on something above it. */
  readonly upward: boolean;
  /** The module dependencies it adds up, most first. */
  readonly dependencies: ReadonlyArray<DsmDependency>;
}

/** The matrix as drawn: its slots, the items in them, and the cells between items. */
export interface DsmLayout {
  readonly slots: ReadonlyArray<DsmSlot>;
  readonly items: ReadonlyArray<DsmItem>;
  readonly cells: ReadonlyArray<DsmCell>;
  /** The most dependencies in one cell, for shading. */
  readonly max: number;
  /** Groups in the order drawn. */
  readonly groups: ReadonlyArray<string>;
}

/** A folder and its modules, in the order drawn. */
export interface DsmFolder {
  group: string;
  modules: Array<DsmModule>;
}

/** A cell's id: its row item's and its column item's. */
export function dsmCellKey(row: DsmItem, column: DsmItem): string {
  return `${row.id}→${column.id}`;
}

/**
 * The cycles among modules: each set of modules that can reach each other through their
 * dependencies (Tarjan's strongly connected components), two or more modules each, largest first.
 */
export function dependencyCycles(
  ids: ReadonlyArray<string>,
  dependencies: ReadonlyArray<DsmDependency>,
): Array<Array<string>> {
  return components(ids, dependencies)
    .filter((component) => component.length > 1)
    .sort((a, b) => b.length - a.length || (a[0] ?? "").localeCompare(b[0] ?? ""));
}

/** Every strongly connected component, one module each where there's no cycle. */
function components(
  ids: ReadonlyArray<string>,
  dependencies: ReadonlyArray<DsmDependency>,
): Array<Array<string>> {
  const out = new Map<string, Array<string>>(ids.map((id) => [id, []]));
  for (const dependency of dependencies) {
    if (dependency.from !== dependency.to && out.has(dependency.to)) {
      out.get(dependency.from)?.push(dependency.to);
    }
  }
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: Array<string> = [];
  const onStack = new Set<string>();
  const found: Array<Array<string>> = [];
  let next = 0;
  // Iterative, so a long chain of modules can't overflow the call stack.
  for (const root of ids) {
    if (index.has(root)) {
      continue;
    }
    const work: Array<{ id: string; edge: number }> = [{ id: root, edge: 0 }];
    index.set(root, next);
    low.set(root, next);
    next += 1;
    stack.push(root);
    onStack.add(root);
    while (work.length > 0) {
      const frame = work.at(-1);
      if (!frame) {
        break;
      }
      const edges = out.get(frame.id) ?? [];
      const to = edges[frame.edge];
      if (to !== undefined) {
        frame.edge += 1;
        if (!index.has(to)) {
          index.set(to, next);
          low.set(to, next);
          next += 1;
          stack.push(to);
          onStack.add(to);
          work.push({ id: to, edge: 0 });
        } else if (onStack.has(to)) {
          low.set(frame.id, Math.min(low.get(frame.id) ?? 0, index.get(to) ?? 0));
        }
        continue;
      }
      work.pop();
      const parent = work.at(-1);
      if (parent) {
        low.set(parent.id, Math.min(low.get(parent.id) ?? 0, low.get(frame.id) ?? 0));
      }
      if (low.get(frame.id) === index.get(frame.id)) {
        const component: Array<string> = [];
        let member: string | undefined;
        do {
          member = stack.pop();
          if (member !== undefined) {
            onStack.delete(member);
            component.push(member);
          }
        } while (member !== undefined && member !== frame.id);
        found.push(component.sort());
      }
    }
  }
  return found;
}

/** The strongly connected components in the order Tarjan finds them, each with its layer. */
interface ComponentLayers {
  found: Array<Array<string>>;
  layers: Array<number>;
  componentOf: Map<string, number>;
}

/** Each strongly connected component and its layer, in the order Tarjan finds them. */
function componentLayers(
  ids: ReadonlyArray<string>,
  dependencies: ReadonlyArray<DsmDependency>,
): ComponentLayers {
  const found = components(ids, dependencies);
  const componentOf = new Map<string, number>();
  found.forEach((component, at) => {
    for (const id of component) {
      componentOf.set(id, at);
    }
  });
  const needs = found.map(() => new Set<number>());
  for (const dependency of dependencies) {
    const from = componentOf.get(dependency.from);
    const to = componentOf.get(dependency.to);
    if (from !== undefined && to !== undefined && from !== to) {
      needs[from]?.add(to);
    }
  }
  // Tarjan finds a component only after everything it depends on, so one pass in order works.
  const layers: Array<number> = [];
  found.forEach((_, at) => {
    let layer = 0;
    for (const need of needs[at] ?? []) {
      layer = Math.max(layer, (layers[need] ?? 0) + 1);
    }
    layers[at] = layer;
  });
  return { found, layers, componentOf };
}

/**
 * Each module's layer: 0 for one that depends on nothing here, otherwise one more than the
 * highest layer it depends on. Modules in a cycle share a layer.
 */
export function dependencyLayers(
  ids: ReadonlyArray<string>,
  dependencies: ReadonlyArray<DsmDependency>,
): Map<string, number> {
  const { layers, componentOf } = componentLayers(ids, dependencies);
  return new Map(ids.map((id) => [id, layers[componentOf.get(id) ?? 0] ?? 0]));
}

/**
 * Each module's place, ordered by layers: lower layers first, and inside a cycle, whichever
 * depends least on the rest of the cycle still to place, so as few dependencies as can be point
 * upward.
 */
export function layeredRanks(
  ids: ReadonlyArray<string>,
  dependencies: ReadonlyArray<DsmDependency>,
): Map<string, number> {
  const { found, layers } = componentLayers(ids, dependencies);
  const ranks = new Map<string, number>();
  const order = found
    .map((component, at) => ({ component, layer: layers[at] ?? 0 }))
    .sort((a, b) => a.layer - b.layer || byName(a.component[0] ?? "", b.component[0] ?? ""));
  // Who depends on whom and how much, read once, rather than once for every module placed.
  const callers = new Map<string, Array<DsmDependency>>();
  for (const dependency of dependencies) {
    const list = callers.get(dependency.to);
    if (dependency.from === dependency.to) {
      continue;
    } else if (list) {
      list.push(dependency);
    } else {
      callers.set(dependency.to, [dependency]);
    }
  }
  for (const { component } of order) {
    const members = [...component].sort(byName);
    const left = new Set(members);
    // How much each module still depends on the rest of its cycle, less what's placed.
    const weight = new Map(members.map((id) => [id, 0]));
    for (const id of members) {
      for (const { from, count } of callers.get(id) ?? []) {
        if (left.has(from)) {
          weight.set(from, (weight.get(from) ?? 0) + Math.max(1, count));
        }
      }
    }
    while (left.size > 0) {
      let best: string | null = null;
      for (const id of members) {
        if (left.has(id) && (best === null || (weight.get(id) ?? 0) < (weight.get(best) ?? 0))) {
          best = id;
        }
      }
      if (best === null) {
        break;
      }
      left.delete(best);
      ranks.set(best, ranks.size);
      for (const { from, count } of callers.get(best) ?? []) {
        if (left.has(from)) {
          weight.set(from, (weight.get(from) ?? 0) - Math.max(1, count));
        }
      }
    }
  }
  return ranks;
}

/** Names in alphabetical order. */
function byName(a: string, b: string): number {
  return a.localeCompare(b);
}

/**
 * Folders, and the modules in each, in the order drawn. By name, alphabetically; by layers,
 * folders by their layer among folders, then modules by their layer within the folder
 * (`layeredRanks`), so every dependency that fits the layering sits below the diagonal and the
 * rest point upward.
 */
export function dsmOrder(
  modules: ReadonlyArray<DsmModule>,
  dependencies: ReadonlyArray<DsmDependency>,
  order: DsmOrder,
): Array<DsmFolder> {
  const groups = [...new Set(modules.map((module) => module.group))].sort(byName);
  const groupOf = new Map(modules.map((module) => [module.id, module.group]));
  let groupRank = new Map<string, number>();
  let moduleRank = new Map<string, number>();
  if (order === "layers") {
    groupRank = layeredRanks(
      groups,
      dependencies.map((dependency) => ({
        from: groupOf.get(dependency.from) ?? "",
        to: groupOf.get(dependency.to) ?? "",
        count: dependency.count,
      })),
    );
    moduleRank = layeredRanks(
      modules.map((module) => module.id),
      dependencies.filter(
        (dependency) => groupOf.get(dependency.from) === groupOf.get(dependency.to),
      ),
    );
  }
  return groups
    .map((group) => ({
      group,
      modules: modules
        .filter((module) => module.group === group)
        .sort(
          (a, b) =>
            (moduleRank.get(a.id) ?? 0) - (moduleRank.get(b.id) ?? 0) || byName(a.label, b.label),
        ),
    }))
    .sort((a, b) => (groupRank.get(a.group) ?? 0) - (groupRank.get(b.group) ?? 0));
}

/**
 * The matrix for `modules` in `order`, with the folders in `collapsed` drawn as one row and
 * column each: every open folder's heading, then its modules, each item's row and column in the
 * same place, and the cells between them added up.
 */
export function layoutDsm(
  modules: ReadonlyArray<DsmModule>,
  dependencies: ReadonlyArray<DsmDependency>,
  order: DsmOrder,
  collapsed: ReadonlySet<string>,
): DsmLayout {
  const ordered = dsmOrder(modules, dependencies, order);
  const slots: Array<DsmSlot> = [];
  const items: Array<DsmItem> = [];
  const itemOf = new Map<string, number>();
  for (const { group, modules: members } of ordered) {
    if (collapsed.has(group)) {
      for (const member of members) {
        itemOf.set(member.id, items.length);
      }
      slots.push({ kind: "group", group, item: items.length });
      items.push({
        // Apart from every module's id, even one that ends in a slash.
        id: markId("folder", group),
        label: group,
        group,
        kind: "group",
        members: members.map((member) => member.id),
        slot: slots.length - 1,
      });
      continue;
    }
    slots.push({ kind: "group", group, item: null });
    for (const member of members) {
      itemOf.set(member.id, items.length);
      slots.push({ kind: "module", group, item: items.length });
      items.push({
        id: member.id,
        label: member.label,
        group,
        kind: "module",
        members: [member.id],
        slot: slots.length - 1,
      });
    }
  }

  const cycleOf = new Map<string, number>();
  dependencyCycles(
    modules.map((module) => module.id),
    dependencies,
  ).forEach((cycle, at) => {
    for (const id of cycle) {
      cycleOf.set(id, at);
    }
  });
  const sums = new Map<string, { row: number; column: number; list: Array<DsmDependency> }>();
  for (const dependency of dependencies) {
    const row = itemOf.get(dependency.from);
    const column = itemOf.get(dependency.to);
    // A dependency inside a collapsed folder is the folder on itself, which the diagonal stands for.
    if (row === undefined || column === undefined || row === column) {
      continue;
    }
    const key = `${row}:${column}`;
    const sum = sums.get(key) ?? { row, column, list: [] };
    sum.list.push(dependency);
    sums.set(key, sum);
  }
  let max = 0;
  const cells = [...sums.values()].map(({ row, column, list }): DsmCell => {
    const count = list.reduce((total, each) => total + each.count, 0);
    max = Math.max(max, count);
    const rowSlot = items[row]?.slot ?? 0;
    const columnSlot = items[column]?.slot ?? 0;
    return {
      row,
      column,
      count,
      cycle: list.some(
        (each) =>
          cycleOf.get(each.from) !== undefined && cycleOf.get(each.from) === cycleOf.get(each.to),
      ),
      upward: order === "layers" && columnSlot > rowSlot,
      dependencies: list.sort((a, b) => b.count - a.count),
    };
  });
  return { slots, items, cells, max, groups: ordered.map(({ group }) => group) };
}

/** How dark a cell is, 0 to 1: on a log scale, so one import still shows beside hundreds. */
export function dsmShade(count: number, max: number): number {
  return max <= 0 ? 0 : 0.18 + 0.82 * logHeat(count, max);
}

/**
 * The columns a grid too narrow for all of them shows: `fits` columns wide, or narrower if it was
 * zoomed in, never wider, so cells stay at their smallest readable size. It starts at the first
 * column and pans no further than either end.
 */
export function dsmColumnView(
  asked: ChartInterval | null,
  fits: number,
  columns: number,
): ChartInterval {
  const width = Math.min(columns, fits, asked ? asked[1] - asked[0] : fits);
  const from = Math.max(0, Math.min(columns - width, asked ? asked[0] : 0));
  return [from, from + width];
}
