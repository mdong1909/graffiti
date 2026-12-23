import type { Action } from "@graffiti/ui/actions";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Group, SegmentedControl, Text } from "@mantine/core";
import {
  ArrowCounterClockwiseIcon,
  ArrowsDownUpIcon,
  ArrowsLeftRightIcon,
  CaretRightIcon,
  CpuIcon,
  SortAscendingIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartButton } from "../ChartButton.tsx";
import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { resetZoomAction, zoomToAction } from "../core/actions.ts";
import type { ChartTip } from "../core/Chart.tsx";
import { formatChange, formatElapsed, formatPercent } from "../core/format.ts";
import { useChartLink, useLinked } from "../core/link.tsx";
import { easedHeat, paintCss } from "../core/paint.ts";
import {
  ALL_STACKS,
  colorByChoices,
  framePaint,
  functionWhere,
  indexProfile,
  mergeStacks,
  nodesByKey,
} from "../flame-chart/profile.ts";
import type { FlameNode, FramePaint, Profile, ProfileColorBy } from "../flame-chart/profile.ts";
import { profileColorByAction, profileFunctionActions } from "../flame-chart/profileActions.ts";
import { ProfileLegend } from "../flame-chart/ProfileLegend.tsx";
import { flameDiff, summarizeFlameDiff } from "./flameDiff.ts";
import type { FlameDiffSize } from "./flameDiff.ts";
import { nodeName } from "./flameGraphLayout.ts";
import type { FlameSort } from "./flameGraphLayout.ts";
import { FlameGraphPlot } from "./FlameGraphPlot.tsx";

/**
 * A flame graph, named by a `card` (what was profiled, as its title: "GET /threads/:thread, after
 * the fix"; a CPU mark, violet, unless the card names another) or by a `label` alone, drawn bare.
 */
export type FlameGraphProps = FlameGraphOwnProps & ChartCardOrLabel;

interface FlameGraphOwnProps {
  profile: Profile;
  /**
   * The run before, so the graph can show what changed: it opens compared with it, each bar red
   * as it grew and blue as it shrank, new stacks striped.
   */
  previous?: Profile | undefined;
  /** Opens as an icicle, the root on top and callees hanging below; its menu turns it over. */
  initialIcicle?: boolean | undefined;
  /**
   * The selected node's id (its stack's key), when the page keeps it; the graph keeps its own
   * otherwise. Selecting a node zooms to it.
   */
  selected?: string | null | undefined;
  /** The node selected, and zoomed to, to start with. */
  initialSelected?: string | null | undefined;
  onSelect?: ((node: FlameNode | null) => void) | undefined;
  /** The app's ways to open a node's function elsewhere, in its bar's menu. */
  actions?: ((node: FlameNode) => ReadonlyArray<Action>) | undefined;
}

/** A node's own time against the tree's hottest node's, 0 to 1, eased so mid values show. */
function nodeHeat(root: FlameNode): (node: FlameNode) => number {
  let most = Number.EPSILON;
  const walk = (node: FlameNode) => {
    if (node !== root) {
      most = Math.max(most, node.self);
    }
    node.children.forEach(walk);
  };
  walk(root);
  return (node) => easedHeat(node.self / most);
}

/** The hottest node by its own time, for the summary. */
function hottestNode(root: FlameNode): FlameNode | null {
  let best: FlameNode | null = null;
  const walk = (node: FlameNode) => {
    if (node !== root && (!best || node.self > best.self)) {
      best = node;
    }
    node.children.forEach(walk);
  };
  walk(root);
  return best;
}

/** A change in milliseconds with its sign: "+1.2 ms", "−4.0 ms". */
function signedElapsed(ms: number): string {
  return ms > 0 ? `+${formatElapsed(ms)}` : ms < 0 ? `−${formatElapsed(-ms)}` : "0";
}

/**
 * A CPU profile with every stack merged: each function as wide as its time down that path,
 * colored by its own time, or, given the run before, as a differential flame graph: red where a
 * stack grew, blue where it shrank, deeper the more it changed, and striped where only one run
 * has it. Bars are sized by the run after, or by the run before to show what went away. Clicking
 * a bar zooms to it, with its callers across the top and a path back.
 */
export function FlameGraph({
  profile,
  previous,
  initialIcicle = false,
  selected: pageSelected,
  initialSelected = null,
  onSelect,
  actions,
  ...props
}: FlameGraphProps): ReactElement {
  const named = resolveChartCard(props, { icon: CpuIcon, color: "violet" });
  const { region } = useTimeClock();
  const link = useChartLink();
  const linked = useLinked();
  const [colorBy, setColorBy] = useState<ProfileColorBy>(previous ? "diff" : "heat");
  const [sizeBy, setSizeBy] = useState<FlameDiffSize>("after");
  const comparing = colorBy === "diff" && previous !== undefined;
  // Sized by before, the run before is drawn and the run after is what it's compared with.
  const drawn = comparing && sizeBy === "before" ? previous : profile;
  const against = comparing ? (sizeBy === "before" ? profile : previous) : undefined;
  const size: FlameDiffSize = comparing ? sizeBy : "after";
  const root = useMemo(() => mergeStacks(indexProfile(drawn)), [drawn]);
  const byKey = useMemo(() => nodesByKey(root), [root]);
  const other = useMemo(
    () => (against ? nodesByKey(mergeStacks(indexProfile(against))) : null),
    [against],
  );
  const diff = useMemo(() => (other ? flameDiff(root, other, size) : null), [root, other, size]);
  const diffSummary = useMemo(
    () => (other ? summarizeFlameDiff(root, other, size) : null),
    [root, other, size],
  );
  // How many stacks the run before had that the run after doesn't, for the switch to show them.
  const gone = useMemo(() => {
    if (!previous) {
      return 0;
    }
    const after = nodesByKey(mergeStacks(indexProfile(profile)));
    return summarizeFlameDiff(mergeStacks(indexProfile(previous)), after, "before").only;
  }, [profile, previous]);
  const heatOf = useMemo(() => nodeHeat(root), [root]);
  const [sort, setSort] = useState<FlameSort>("name");
  const [rootOnTop, setRootOnTop] = useState(initialIcicle);
  const [focusKey, setFocusKey] = useState(initialSelected ?? ALL_STACKS);
  const [ownSelected, setOwnSelected] = useState<string | null>(initialSelected);
  const selectedKey = pageSelected === undefined ? ownSelected : pageSelected;
  // A node the page selects zooms in as a click does. A pick here sets `ownSelected` too, so it
  // zooms only once.
  const outside = selectedKey !== ownSelected ? selectedKey : null;
  const [seenOutside, setSeenOutside] = useState<string | null>(null);
  if (outside !== seenOutside) {
    setSeenOutside(outside);
    if (outside !== null) {
      setFocusKey(outside);
    }
  }
  const focus = byKey.get(focusKey) ?? root;
  const paint = useCallback(
    (node: FlameNode): FramePaint => {
      const changed = diff?.get(node.id);
      if (!changed) {
        return framePaint(drawn, node.fn, colorBy === "diff" ? "heat" : colorBy, heatOf(node));
      }
      return {
        ...framePaint(drawn, node.fn, "diff", changed.change),
        hatch: changed.only !== null,
      };
    },
    [drawn, colorBy, diff, heatOf],
  );
  const tooltip = (node: FlameNode): ChartTip => {
    const where = node === root ? null : functionWhere(drawn, node.fn);
    const changed = diff?.get(node.id);
    return {
      label: nodeName(node),
      items: [
        ...(where ? [where] : []),
        ...(changed
          ? [
              {
                id: "before",
                label: "Before",
                value: changed.only === "after" ? "Didn’t run" : formatElapsed(changed.before),
              },
              {
                id: "after",
                label: "After",
                value: changed.only === "before" ? "Didn’t run" : formatElapsed(changed.after),
              },
              {
                id: "change",
                label:
                  changed.only === "after" ? "New" : changed.only === "before" ? "Gone" : "Change",
                value: `${signedElapsed(changed.after - changed.before)}, ${formatChange(changed.change, region)}`,
                color: paintCss({ diff: changed.change }),
              },
            ]
          : [
              { id: "total", label: "In all", value: formatElapsed(node.total) },
              { id: "self", label: "Its own", value: formatElapsed(node.self) },
              {
                id: "share",
                label: "Of all CPU",
                value: formatPercent(node.total / Math.max(Number.EPSILON, root.total), region),
              },
            ]),
      ],
    };
  };
  const menu = (): Array<Action> => [
    profileColorByAction(colorBy, colorByChoices(profile, previous !== undefined), setColorBy),
    ...(comparing
      ? [
          {
            group: "other",
            label: sizeBy === "after" ? "Size by the run before" : "Size by the run after",
            icon: ArrowsLeftRightIcon,
            onSelect: () => setSizeBy(sizeBy === "after" ? "before" : "after"),
          } satisfies Action,
        ]
      : []),
    {
      group: "other",
      label: sort === "name" ? "Sort by time" : "Sort by name",
      icon: SortAscendingIcon,
      onSelect: () => setSort(sort === "name" ? "weight" : "name"),
    },
    {
      group: "other",
      label: rootOnTop ? "Root below" : "Root on top",
      icon: ArrowsDownUpIcon,
      onSelect: () => setRootOnTop(!rootOnTop),
    },
    ...(focus === root ? [] : [resetZoomAction(() => setFocusKey(ALL_STACKS))]),
  ];
  const hottest = hottestNode(root);
  const now = comparing && sizeBy === "before" ? (other?.get(ALL_STACKS)?.total ?? 0) : root.total;
  const was = comparing
    ? sizeBy === "before"
      ? root.total
      : other?.get(ALL_STACKS)?.total
    : undefined;
  const changes = diffSummary
    ? [
        diffSummary.grew
          ? ` Grew most: ${diffSummary.grew.node.fn}, ${signedElapsed(diffSummary.grew.by)} of its own time.`
          : "",
        diffSummary.shrank
          ? ` Shrank most: ${diffSummary.shrank.node.fn}, ${signedElapsed(diffSummary.shrank.by)}.`
          : "",
        diffSummary.only > 0
          ? ` ${diffSummary.only} ${diffSummary.only === 1 ? "stack" : "stacks"} ${size === "after" ? "new since before" : "gone since before"}, striped.`
          : "",
      ].join("")
    : hottest
      ? ` Most own time: ${hottest.fn}, ${formatElapsed(hottest.self)}.`
      : "";
  return (
    <ChartCardOrBare
      card={named.card}
      end={
        <>
          {was !== undefined ? (
            <Text
              fz="xs"
              c="dimmed"
              td="line-through"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {formatElapsed(was)}
            </Text>
          ) : null}
          <Text fz="xs" fw={600} style={{ fontVariantNumeric: "tabular-nums" }}>
            {formatElapsed(now)}
          </Text>
        </>
      }
      actions={menu}
    >
      <Group gap="sm" wrap="wrap" justify="space-between">
        {previous ? (
          <Group gap="sm" wrap="wrap">
            <SegmentedControl
              size="xs"
              aria-label="Compare with the run before"
              value={comparing ? "compare" : "profile"}
              onChange={(value) => setColorBy(value === "compare" ? "diff" : "heat")}
              data={[
                { value: "profile", label: "This profile" },
                { value: "compare", label: "Compared with before" },
              ]}
            />
            {comparing ? (
              <SegmentedControl
                size="xs"
                aria-label="Size bars by"
                value={sizeBy}
                onChange={(value) => setSizeBy(value === "before" ? "before" : "after")}
                data={[
                  { value: "after", label: "Sized by after" },
                  {
                    value: "before",
                    label: gone > 0 ? `Sized by before, ${gone} gone` : "Sized by before",
                  },
                ]}
              />
            ) : null}
          </Group>
        ) : null}
        <ProfileLegend
          profile={drawn}
          colorBy={comparing ? "diff" : colorBy === "diff" ? "heat" : colorBy}
          only={comparing && (diffSummary?.only ?? 0) > 0 ? size : undefined}
        />
      </Group>
      {focus !== root ? (
        <FocusPath node={focus} onZoom={(node) => setFocusKey(node?.id ?? ALL_STACKS)} />
      ) : null}
      <FlameGraphPlot
        label={`${named.label}, ${comparing ? "differential flame graph" : rootOnTop ? "icicle graph" : "flame graph"}`}
        summary={`Every stack merged, ${formatElapsed(now)} of CPU${was !== undefined ? `, against ${formatElapsed(was)} before` : ""}${comparing ? `, sized by the run ${size}` : ""}.${changes}`}
        root={root}
        focusKey={focus.id}
        selectedKey={selectedKey}
        onSelect={(node) => {
          setOwnSelected(node?.id ?? null);
          onSelect?.(node);
          if (node) {
            setFocusKey(node.id);
          }
        }}
        onActivate={(node) => setFocusKey(node.id)}
        direction={rootOnTop ? "down" : "up"}
        sort={sort}
        paint={paint}
        tooltip={tooltip}
        chartActions={menu}
        actions={(node) =>
          node === root
            ? []
            : profileFunctionActions({
                fn: node.fn,
                profile: drawn,
                zoom: zoomToAction(() => setFocusKey(node.id)),
                open: actions?.(node),
                span: node.span,
                showSpan: linked
                  ? (span) => link.select({ kind: "span", id: span, label: span })
                  : undefined,
                compare: previous && !comparing ? () => setColorBy("diff") : undefined,
              })
        }
      />
    </ChartCardOrBare>
  );
}

/** The path down to the node zoomed into, with a way back to every stack. */
function FocusPath({
  node,
  onZoom,
}: {
  node: FlameNode;
  onZoom: (node: FlameNode | null) => void;
}): ReactElement {
  const path: Array<FlameNode> = [];
  for (let at: FlameNode | null = node; at; at = at.parent) {
    path.unshift(at);
  }
  return (
    <Group gap={2} wrap="wrap">
      <ChartButton
        onClick={() => onZoom(null)}
        aria-label="Show every stack"
        mr="xs"
        style={{ display: "grid", placeItems: "center" }}
      >
        <ArrowCounterClockwiseIcon size={14} color="var(--graffiti-chart-axis)" />
      </ChartButton>
      {path.map((each, at) => (
        <Group key={each.id} gap={2} wrap="nowrap">
          {at > 0 ? (
            <CaretRightIcon size={10} color="var(--graffiti-chart-axis)" aria-hidden />
          ) : null}
          <ChartButton
            onClick={() => onZoom(each)}
            fz="xs"
            fw={each === node ? 600 : 400}
            aria-current={each === node || undefined}
            {...(each.parent !== null && { ff: "monospace" })}
            {...(each !== node && { c: "dimmed" })}
          >
            {nodeName(each)}
          </ChartButton>
        </Group>
      ))}
    </Group>
  );
}
