import type { Action } from "@graffiti/ui/actions";
import { ArrowsInSimpleIcon, ArrowsOutSimpleIcon } from "@phosphor-icons/react";
import { useCallback, useMemo } from "react";

import { useChartState } from "./chartState.ts";
import { flattenChartTree } from "./rows.ts";
import type { ChartTreeRow } from "./rows.ts";

/**
 * How rows fold, for `ChartRows`: it indents each row's name by its depth, draws its caret, and
 * folds it from the caret, a click on a name that selects nothing, and the Left and Right keys.
 * `useChartTree` makes one; rows of a shape of their own (a section over lanes) can write their own.
 */
export interface ChartRowTree<R> {
  /** How deep the row sits, 0 at the top. */
  readonly depth: (row: R) => number;
  /** Whether the row's children show; undefined for a row without any. */
  readonly expanded: (row: R) => boolean | undefined;
  /** Shows or hides the row's children. */
  readonly toggle: (row: R, open: boolean) => void;
}

/** A tree for `useChartTree`. Keep `children` and `id` stable, as module functions. */
export interface ChartTreeSource<N> {
  readonly roots: ReadonlyArray<N>;
  readonly children: (node: N) => ReadonlyArray<N>;
  readonly id: (node: N) => string;
  /** The nodes folded to start with, and again whenever `roots` changes; none by default. */
  readonly initialCollapsed?: (() => ReadonlySet<string>) | undefined;
}

/** A tree's rows and what folds them, from `useChartTree`. Hand it to `ChartRows` as its `tree`. */
export interface ChartTree<N> extends ChartRowTree<ChartTreeRow<N>> {
  /** The nodes as rows, depth first, without the children of folded nodes. */
  readonly rows: ReadonlyArray<ChartTreeRow<N>>;
  /** Node `id`'s row, or -1 while it's folded away. */
  readonly rowOf: (id: string) => number;
  /** Shows or hides node `id`'s children. */
  readonly setOpen: (id: string, open: boolean) => void;
  /** Opens every node above `id`, so its row shows. */
  readonly reveal: (id: string) => void;
  /** Folds exactly these nodes, like a tree's own starting point. */
  readonly setCollapsed: (ids: ReadonlySet<string>) => void;
  /** Expand all and Collapse all, for the chart's ⋯ menu. Collapse all keeps the roots open. */
  readonly menu: () => ReadonlyArray<Action>;
  /** Expand or Collapse, for node `id`'s menu; nothing for a node without children. */
  readonly actions: (id: string) => ReadonlyArray<Action>;
}

const NOTHING_FOLDED: ReadonlySet<string> = new Set();

/**
 * A tree drawn as rows that fold: a trace's spans, a pipeline's jobs, a heap's retainers. It keeps
 * which nodes are folded, starting over from `initialCollapsed` when `roots` changes.
 */
export function useChartTree<N>({
  roots,
  children,
  id,
  initialCollapsed,
}: ChartTreeSource<N>): ChartTree<N> {
  const [collapsed, setCollapsed] = useChartState<ReadonlySet<string>>(
    () => initialCollapsed?.() ?? NOTHING_FOLDED,
    [roots],
  );
  // Each node's parent, and every node with children below the roots, walked once per tree.
  const shape = useMemo(() => {
    const parents = new Map<string, string>();
    const folders: Array<string> = [];
    const stack = roots.map((node) => ({ node, root: true }));
    for (let entry = stack.pop(); entry; entry = stack.pop()) {
      const kids = children(entry.node);
      const key = id(entry.node);
      if (kids.length > 0 && !entry.root) {
        folders.push(key);
      }
      for (const kid of kids) {
        parents.set(id(kid), key);
        stack.push({ node: kid, root: false });
      }
    }
    return { parents, folders };
  }, [roots, children, id]);
  const rows = useMemo(
    () => flattenChartTree(roots, children, id, collapsed),
    [roots, children, id, collapsed],
  );
  const index = useMemo(() => new Map(rows.map((row, at) => [id(row.node), at])), [rows, id]);

  const setOpen = useCallback(
    (key: string, open: boolean) =>
      setCollapsed((current) => {
        if (current.has(key) !== open) {
          return current;
        }
        const next = new Set(current);
        if (open) {
          next.delete(key);
        } else {
          next.add(key);
        }
        return next;
      }),
    [setCollapsed],
  );

  return {
    rows,
    rowOf: (key) => index.get(key) ?? -1,
    depth: (row) => row.depth,
    expanded: (row) => (row.hasChildren ? !row.collapsed : undefined),
    toggle: (row, open) => setOpen(id(row.node), open),
    setOpen,
    reveal: (key) =>
      setCollapsed((current) => {
        let next: Set<string> | null = null;
        for (let up = shape.parents.get(key); up !== undefined; up = shape.parents.get(up)) {
          if (current.has(up)) {
            next ??= new Set(current);
            next.delete(up);
          }
        }
        return next ?? current;
      }),
    setCollapsed,
    menu: () => [
      {
        group: "other",
        label: "Expand all",
        icon: ArrowsOutSimpleIcon,
        onSelect: () => setCollapsed(NOTHING_FOLDED),
      },
      {
        group: "other",
        label: "Collapse all",
        icon: ArrowsInSimpleIcon,
        onSelect: () => setCollapsed(new Set(shape.folders)),
      },
    ],
    actions: (key) => {
      const row = rows[index.get(key) ?? -1];
      if (!row?.hasChildren) {
        return [];
      }
      return [
        {
          group: "other",
          label: row.collapsed ? "Expand" : "Collapse",
          icon: row.collapsed ? ArrowsOutSimpleIcon : ArrowsInSimpleIcon,
          onSelect: () => setOpen(key, row.collapsed),
        },
      ];
    },
  };
}
