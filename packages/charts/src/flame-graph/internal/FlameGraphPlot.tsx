import type { Action } from "@graffiti/ui/actions";
import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";

import { Chart } from "../../core/Chart.tsx";
import type { ChartFrame, ChartTip } from "../../core/Chart.tsx";
import { formatElapsed } from "../../core/format.ts";
import { markId } from "../../core/internal/markId.ts";
import type { LinkedThing } from "../../core/link.tsx";
import { nodesByKey } from "../../flame-chart/profile.ts";
import type { FlameNode, FramePaint } from "../../flame-chart/profile.ts";
import {
  flameGraphHeight,
  flameGraphMarks,
  nodeName,
  placeNodes,
  stepNode,
} from "./flameGraphLayout.ts";
import type { FlameSort } from "./flameGraphLayout.ts";

export interface FlameGraphPlotProps {
  /** What the graph shows, as its accessible name. */
  label: string;
  summary: string;
  root: FlameNode;
  /** The node zoomed into: it and its callers fill the width. */
  focusKey: string;
  selectedKey: string | null;
  onSelect: (node: FlameNode | null) => void;
  /** Enter or a double-click on a node; zooms to it by default. */
  onActivate?: ((node: FlameNode) => void) | undefined;
  /** "down" puts the root on top; "up" puts it at the bottom. */
  direction: "down" | "up";
  sort: FlameSort;
  paint: (node: FlameNode) => FramePaint;
  tooltip: (node: FlameNode) => ChartTip;
  actions: (node: FlameNode) => ReadonlyArray<Action>;
  chartActions?: (() => ReadonlyArray<Action>) | undefined;
  /** Leaves the root's row out, for a graph drawn right under another with the same root. */
  hideRoot?: boolean | undefined;
}

/** The x axis: shares of the width, which never zoom; clicking a node zooms by laying out again. */
const SHARE = { domain: [0, 1] } as const;

/** A node as linked charts see it, told apart by the way its graph grows (callers or callees). */
function nodeLink(node: FlameNode, direction: "up" | "down"): LinkedThing {
  return {
    kind: "frame",
    id: markId("flame-graph", direction, node.id),
    label: node.fn,
    span: node.span ?? undefined,
  };
}

/**
 * Merged stacks as bars, each as wide as its share of the time, drawn through `Chart`. The flame
 * graph and both halves of callers and callees draw with it. The arrow keys move between caller
 * and callee and along a row.
 */
export function FlameGraphPlot(props: FlameGraphPlotProps): ReactElement {
  const { root, focusKey, sort, direction, paint } = props;
  const hideRoot = props.hideRoot ?? false;
  const focus = useMemo(() => nodesByKey(root).get(focusKey) ?? root, [root, focusKey]);
  const placed = useMemo(() => placeNodes(focus, sort), [focus, sort]);
  const height = flameGraphHeight(root, hideRoot);
  const layout = useCallback(
    (frame: ChartFrame) =>
      flameGraphMarks({ placed, root, focus, direction, hideRoot, width: frame.width, paint }),
    [placed, root, focus, direction, hideRoot, paint],
  );
  return (
    <Chart<FlameNode>
      label={props.label}
      summary={props.summary}
      height={height}
      x={SHARE}
      y={{ domain: [0, height], direction: "down" }}
      layout={layout}
      describe={(node) =>
        `${nodeName(node)}, ${formatElapsed(node.total)} in all, ${formatElapsed(node.self)} its own.`
      }
      tooltip={props.tooltip}
      actions={props.actions}
      chartActions={props.chartActions}
      link={(node) => nodeLink(node, direction)}
      selected={props.selectedKey}
      // Clicking zooms into a frame; fading the rest would hide what it called.
      selectionFades={false}
      onSelect={props.onSelect}
      onActivate={props.onActivate}
      navigate={(node, step) =>
        stepNode(placed, node, step, { direction, root, hideRoot })?.id ?? null
      }
    />
  );
}
