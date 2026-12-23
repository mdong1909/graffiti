import { numberFormats } from "@graffiti/shared/format/format.js";
import type { Action } from "@graffiti/ui/actions";
import { ContextMenu } from "@graffiti/ui/ContextMenu";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Group, Text } from "@mantine/core";
import {
  AnchorSimpleIcon,
  CaretRightIcon,
  CubeIcon,
  DatabaseIcon,
  PathIcon,
  TreeStructureIcon,
} from "@phosphor-icons/react";
import { Fragment, useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartButton } from "../ChartButton.tsx";
import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import { copyAction } from "../core/actions.ts";
import type { ChartTip } from "../core/Chart.tsx";
import { ChartRows } from "../core/ChartRows.tsx";
import type { ChartRowsLayout } from "../core/ChartRows.tsx";
import { useChartState } from "../core/chartState.ts";
import { formatBytes } from "../core/format.ts";
import { inkOn, paintCss } from "../core/paint.ts";
import { ROW_INDENT } from "../core/rows.ts";
import type { ChartTreeRow } from "../core/rows.ts";
import type { ChartMark } from "../core/scene.ts";
import { useChartTree } from "../core/tree.ts";
import { durationLabel } from "../trace-waterfall/durationLabel.ts";
import {
  HEAP_KINDS,
  HEAP_OBJECT_KINDS,
  heapChildren,
  heaviestHolder,
  heaviestPathOpen,
  indexHeap,
  pathToRoot,
  retainerPath,
} from "./retainers.ts";
import type { HeapObject } from "./retainers.ts";

export type { HeapObject, HeapObjectKind } from "./retainers.ts";

/**
 * A heap's retainers, named by a `card` (what the snapshot is of, as its title: "notes-api, heap
 * snapshot"; a tree mark, blue, unless the card names another) or by a `label` alone, drawn bare.
 */
export type RetainerTreeProps = RetainerTreeOwnProps & ChartCardOrLabel;

interface RetainerTreeOwnProps {
  /** The GC roots, each holding the objects it keeps alive. */
  roots: ReadonlyArray<HeapObject>;
  /** An object selected from the start, its path open; the tree opens down the heaviest path otherwise. */
  initialSelected?: string | null | undefined;
  /** The selected object's id, when the page keeps it; its path opens when it changes. */
  selected?: string | null | undefined;
  onSelect?: ((object: HeapObject | null) => void) | undefined;
  /** An object's own links and actions (its constructor's source, its allocation stack), in its menu. */
  actions?: ((object: HeapObject) => ReadonlyArray<Action>) | undefined;
  /** The tallest the tree grows, its column headings and path included, before its rows scroll. */
  maxHeight?: number | undefined;
}

type HeapRow = ChartTreeRow<HeapObject>;

const ROW = 26;
const RETAINED_BAR = 16;
const SHALLOW_BAR = 8;
const NAMES = 320;
/** Where a tree guide sits in its level's indent: under the caret of the object above. */
const GUIDE = 8;
/** The shallow column's share of the plot, then a gap, then the retained column to the end. */
const SHALLOW_COLUMN = 0.28;
const RETAINED_FROM = 0.33;
/** How much of its column the largest shallow size fills, leaving room for its label after it. */
const SHALLOW_FILL = 0.62;

/**
 * What keeps a heap's objects alive: a row per object under the object holding it, from the GC
 * roots down, siblings sorted by retained size. Each row has two bars, its own size and what
 * freeing it would free, on one scale for the whole heap. It opens down the heaviest path, where
 * most of the heap goes. Hovering or selecting an object lights its path up to its GC root, and
 * the path reads under the tree, as code would reach it.
 */
export function RetainerTree(props: RetainerTreeProps): ReactElement {
  const {
    roots,
    initialSelected = null,
    onSelect,
    actions: objectActions,
    maxHeight = 480,
  } = props;
  const named = resolveChartCard(props, { icon: TreeStructureIcon, color: "blue" });
  const numbers = numberFormats(useTimeClock().region);
  const index = useMemo(() => indexHeap(roots), [roots]);
  // A new snapshot opens down its own heaviest path, with nothing of the last one selected.
  const tree = useChartTree({
    roots: useMemo(() => roots.toSorted((a, b) => b.retained - a.retained), [roots]),
    children: heapChildren,
    id: objectId,
    initialCollapsed: () => {
      const closed = heaviestPathOpen(roots);
      for (const above of initialSelected ? pathToRoot(index, initialSelected).slice(0, -1) : []) {
        closed.delete(above.id);
      }
      return closed;
    },
  });
  const [ownSelected, setOwnSelected] = useChartState<string | null>(initialSelected, [roots]);
  const selected = props.selected === undefined ? ownSelected : props.selected;
  // An object the page selects opens the path down to it. A pick here sets `ownSelected` too, so
  // it opens nothing more.
  const outside = selected !== ownSelected ? selected : null;
  const [seenOutside, setSeenOutside] = useState<string | null>(null);
  if (outside !== seenOutside) {
    setSeenOutside(outside);
    if (outside !== null && index.objects.has(outside)) {
      tree.reveal(outside);
    }
  }
  const { rows } = tree;
  const path = useMemo(() => (selected ? pathToRoot(index, selected) : []), [index, selected]);
  // The path's rows, so the names column can draw it down the tree.
  const pathRows = path.map((object) => tree.rowOf(object.id));
  const percent = (bytes: number) => percentOf(bytes, index.total);

  const pick = (id: string | null) => {
    setOwnSelected(id);
    onSelect?.(id === null ? null : (index.objects.get(id) ?? null));
    if (id !== null) {
      tree.reveal(id);
    }
  };

  const { largestShallow, total } = index;
  const layout: ChartRowsLayout<HeapRow, HeapObject> = useCallback(
    (slice, first, frame) => {
      const marks: Array<ChartMark<HeapObject>> = [];
      slice.forEach((row, offset) => {
        const object = row.node;
        const paint = HEAP_KINDS[object.kind].color;
        const rowTop = (first + offset) * frame.rowHeight;
        const retainedTop = rowTop + (frame.rowHeight - RETAINED_BAR) / 2;
        const shallowTop = rowTop + (frame.rowHeight - SHALLOW_BAR) / 2;
        const shallowTo =
          (largestShallow > 0 ? object.shallow / largestShallow : 0) *
          SHALLOW_COLUMN *
          SHALLOW_FILL;
        const retainedTo =
          RETAINED_FROM + (total > 0 ? object.retained / total : 0) * (1 - RETAINED_FROM);
        marks.push(
          {
            kind: "rect",
            id: `shallow:${object.id}`,
            datum: object,
            x: 0,
            w: shallowTo,
            y: shallowTop,
            h: SHALLOW_BAR,
            radius: 2,
            minWidth: 2,
            fill: { color: paint },
          },
          // Always after its bar: a shallow bar is too thin to hold its size.
          {
            kind: "text",
            x: shallowTo,
            y: rowTop + frame.rowHeight / 2,
            dx: 6,
            text: formatBytes(object.shallow),
            align: "left",
            fill: "axis",
          },
          {
            kind: "rect",
            id: object.id,
            datum: object,
            x: RETAINED_FROM,
            w: retainedTo - RETAINED_FROM,
            y: retainedTop,
            h: RETAINED_BAR,
            radius: 3,
            minWidth: 2,
            fill: { color: paint, part: "fill" },
            stroke: { color: paint, part: "edge" },
            lineWidth: 1,
          },
          durationLabel({
            text: `${formatBytes(object.retained)}, ${percentOf(object.retained, total)}`,
            from: RETAINED_FROM,
            to: retainedTo,
            top: retainedTop,
            height: RETAINED_BAR,
            ink: inkOn({ color: paint, part: "fill" }),
            before: RETAINED_FROM,
          }),
        );
      });
      return marks;
    },
    [largestShallow, total],
  );

  const allPaths = (object: HeapObject) =>
    pathToRoot(index, object.id).flatMap((each) => [each.id, `shallow:${each.id}`]);

  const actionsFor = (object: HeapObject): ReadonlyArray<Action> => {
    const reach = retainerPath(pathToRoot(index, object.id));
    return [
      ...(objectActions?.(object) ?? []),
      ...(reach ? [copyAction("path", reach)] : []),
      copyAction("name", object.name),
      ...tree.actions(object.id),
    ];
  };

  const menu = (): ReadonlyArray<Action> => [
    {
      group: "other",
      label: "Open the heaviest path",
      icon: PathIcon,
      onSelect: () => tree.setCollapsed(heaviestPathOpen(roots)),
    },
    ...tree.menu(),
  ];

  const describe = (object: HeapObject) => {
    const steps = pathToRoot(index, object.id).length - 1;
    return `${objectName(object)}, ${HEAP_KINDS[object.kind].label.toLowerCase()}, retains ${formatBytes(object.retained)} (${percent(object.retained)} of the heap), its own ${formatBytes(object.shallow)}${steps > 0 ? `, ${numbers.count(steps, "step")} from a GC root` : ""}.`;
  };

  const tooltip = (object: HeapObject): ChartTip => {
    const steps = pathToRoot(index, object.id).length - 1;
    return {
      label: objectName(object),
      items: [
        {
          id: "retained",
          label: "Retained",
          value: `${formatBytes(object.retained)}, ${percent(object.retained)}`,
          color: paintCss({ color: HEAP_KINDS[object.kind].color }),
        },
        { id: "shallow", label: "Shallow", value: formatBytes(object.shallow) },
        { id: "kind", label: "Kind", value: HEAP_KINDS[object.kind].label },
        ...(steps > 0
          ? [{ id: "steps", label: "From a GC root", value: numbers.count(steps, "step") }]
          : []),
      ],
    };
  };

  const kinds = useMemo(() => {
    const used = new Set([...index.objects.values()].map((object) => object.kind));
    return HEAP_OBJECT_KINDS.filter((kind) => used.has(kind));
  }, [index]);
  const holder = useMemo(() => heaviestHolder(roots, total), [roots, total]);
  const summary = `${numbers.count(index.objects.size, "object")}, ${formatBytes(total)} in all.${holder ? ` Most of it, ${formatBytes(holder.retained)} (${percent(holder.retained)}), is held at ${retainerPath(pathToRoot(index, holder.id))}, ${holder.name}.` : ""}`;

  return (
    <ChartCardOrBare
      card={named.card}
      actions={menu}
      end={
        <Text fz="xs" fw={600} style={{ fontVariantNumeric: "tabular-nums" }}>
          {formatBytes(total)}
        </Text>
      }
    >
      <Group gap={16} wrap="wrap">
        <Group gap={6} wrap="nowrap">
          <CubeIcon size={14} color={paintCss("axis")} />
          <Text fz="xs" c="dimmed">
            {numbers.count(index.objects.size, "object")}
          </Text>
        </Group>
        <Group gap={6} wrap="nowrap">
          <DatabaseIcon size={14} color={paintCss("axis")} />
          <Text fz="xs" c="dimmed">
            {formatBytes(total)} retained
          </Text>
        </Group>
        {holder ? (
          <ChartButton
            onClick={() => pick(holder.id)}
            style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}
          >
            <PathIcon size={14} color={paintCss("focus")} style={{ flex: "none" }} />
            <Text fz="xs" c="dimmed" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
              Most held at{" "}
              <Text span inherit ff="monospace" c="var(--mantine-color-text)">
                {retainerPath(pathToRoot(index, holder.id))}
              </Text>
              , {percent(holder.retained)}
            </Text>
          </ChartButton>
        ) : null}
        <ChartLegend
          align="start"
          items={kinds.map((kind) => ({
            id: kind,
            label: HEAP_KINDS[kind].label,
            color: paintCss({ color: HEAP_KINDS[kind].color }),
          }))}
        />
      </Group>
      <ChartRows<HeapRow, HeapObject>
        label={named.label}
        summary={summary}
        rows={rows}
        rowKey={(row) => row.node.id}
        rowHeight={ROW}
        maxHeight={maxHeight}
        x={{ domain: [0, 1] }}
        header={<ColumnHeadings />}
        footer={<RetainerPath path={path} onPick={(object) => pick(object.id)} percent={percent} />}
        layout={layout}
        nameWidth={NAMES}
        name={(row, at) => (
          <ObjectName
            row={row}
            at={at}
            pathRows={pathRows}
            selected={row.node.id === selected}
            actions={() => actionsFor(row.node)}
          />
        )}
        tree={tree}
        selectableRows
        rowOf={(id) => tree.rowOf(id.replace(/^shallow:/, ""))}
        // The path's rows above the selected one, washed so the chain reads across the rows.
        linkedRows={path.slice(0, -1).map((object) => object.id)}
        related={allPaths}
        describe={describe}
        tooltip={tooltip}
        actions={actionsFor}
        chartActions={menu}
        selected={selected}
        onSelect={(object) => pick(object?.id ?? null)}
        navigate={(object, direction) => {
          const at = tree.rowOf(object.id);
          if (direction === "up" || direction === "down") {
            return rows[at + (direction === "down" ? 1 : -1)]?.node.id ?? null;
          }
          if (rows[at]?.hasChildren) {
            tree.setOpen(object.id, direction === "right");
          }
          return object.id;
        }}
      />
    </ChartCardOrBare>
  );
}

function objectId(object: HeapObject): string {
  return object.id;
}

/** "cache Map": how its holder holds it, then what it is. */
function objectName(object: HeapObject): string {
  return object.edge ? `${object.edge} ${object.name}` : object.name;
}

function percentOf(bytes: number, total: number): string {
  const value = total > 0 ? (bytes / total) * 100 : 0;
  return `${value > 0 && value < 1 ? "<1" : Math.round(value)}%`;
}

/** The two columns' names over the plot. */
function ColumnHeadings(): ReactElement {
  return (
    <div style={{ display: "flex", paddingBottom: 4 }}>
      <Text fz="xs" c="dimmed" style={{ width: `${SHALLOW_COLUMN * 100}%` }}>
        Shallow size
      </Text>
      <Text fz="xs" c="dimmed" style={{ marginLeft: `${(RETAINED_FROM - SHALLOW_COLUMN) * 100}%` }}>
        Retained size
      </Text>
    </div>
  );
}

/**
 * An object's name in the names column: guides down from each object above it, its kind's
 * swatch, how it's held, and what it is. The guides on the selected object's path are lit.
 */
function ObjectName({
  row,
  at,
  pathRows,
  selected,
  actions,
}: {
  row: HeapRow;
  at: number;
  pathRows: ReadonlyArray<number>;
  selected: boolean;
  actions: () => ReadonlyArray<Action>;
}): ReactElement {
  const object = row.node;
  const kind = HEAP_KINDS[object.kind];
  return (
    <ContextMenu actions={actions} label="Object">
      <span
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          alignSelf: "stretch",
          gap: 6,
          width: "100%",
          minWidth: 0,
          paddingRight: 6,
        }}
      >
        {Array.from({ length: row.depth }, (_, level) => {
          // Lit between the path's object at this level and the next one down, which this row is in.
          const lit = (pathRows[level] ?? -1) < at && at <= (pathRows[level + 1] ?? -1);
          return (
            <span
              key={level}
              aria-hidden
              style={{
                position: "absolute",
                // Back past the caret and the levels' indents, from where the rows put the name.
                left: (level - row.depth) * ROW_INDENT - 16 + GUIDE,
                top: 0,
                bottom: 0,
                width: lit ? 2 : 1,
                background: paintCss(lit ? "focus" : "grid"),
              }}
            />
          );
        })}
        {object.kind === "root" ? (
          <AnchorSimpleIcon
            size={12}
            weight="bold"
            color={paintCss({ color: kind.color })}
            style={{ flex: "none" }}
            aria-label={kind.label}
          />
        ) : (
          <span
            aria-hidden
            style={{
              width: 8,
              height: 8,
              flex: "none",
              borderRadius: "var(--mantine-radius-xl)",
              cornerShape: "round",
              background: paintCss({ color: kind.color }),
            }}
          />
        )}
        <Text
          ff="monospace"
          fz="xs"
          truncate
          fw={selected ? 600 : 400}
          style={{ flex: 1, minWidth: 0, userSelect: "text" }}
        >
          {object.edge ? (
            <Text span inherit c="dimmed">
              {object.edge}{" "}
            </Text>
          ) : null}
          {object.name}
        </Text>
      </span>
    </ContextMenu>
  );
}

/** The selected object's chain from its GC root, each step a link to select it. */
function RetainerPath({
  path,
  onPick,
  percent,
}: {
  path: ReadonlyArray<HeapObject>;
  onPick: (object: HeapObject) => void;
  percent: (bytes: number) => string;
}): ReactElement {
  const last = path.at(-1);
  if (!last) {
    return (
      <Text fz="xs" c="dimmed">
        Select an object to see what keeps it alive.
      </Text>
    );
  }
  return (
    <Group gap={6} wrap="wrap" aria-label="Path to the GC root">
      <PathIcon size={14} color={paintCss("focus")} />
      <Text fz="xs" c="dimmed">
        Kept alive by
      </Text>
      {path.map((object, step) => (
        <Fragment key={object.id}>
          {step > 0 ? <CaretRightIcon size={10} color={paintCss("axis")} aria-hidden /> : null}
          <ChartButton
            onClick={() => onPick(object)}
            style={{ display: "flex", alignItems: "center", gap: 4 }}
          >
            <span
              aria-hidden
              style={{
                width: 6,
                height: 6,
                borderRadius: "var(--mantine-radius-xl)",
                cornerShape: "round",
                background: paintCss({ color: HEAP_KINDS[object.kind].color }),
              }}
            />
            <Text ff="monospace" fz="xs" fw={object === last ? 600 : 400}>
              {objectName(object)}
            </Text>
          </ChartButton>
        </Fragment>
      ))}
      <Text fz="xs" c="dimmed" style={{ fontVariantNumeric: "tabular-nums" }}>
        {formatBytes(last.retained)}, {percent(last.retained)} of the heap
      </Text>
    </Group>
  );
}
