import { numberFormats } from "@graffiti/shared/format/format.js";
import { exactLabel, momentLabel, timeRangeLabel } from "@graffiti/shared/time/time.ts";
import { AccountAvatar } from "@graffiti/ui/AccountAvatar";
import type { Action } from "@graffiti/ui/actions";
import { RelativeTime } from "@graffiti/ui/RelativeTime";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Anchor, Group, Stack, Text } from "@mantine/core";
import {
  ArrowDownIcon,
  ArrowLineUpIcon,
  GitBranchIcon,
  GitCommitIcon,
  GitMergeIcon,
  TagIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useRef, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { colorByAction, copyAction } from "../core/actions.ts";
import type { ChartTip } from "../core/Chart.tsx";
import { ChartRows } from "../core/ChartRows.tsx";
import type { ChartRowsHandle, ChartRowsLayout } from "../core/ChartRows.tsx";
import { useElementWidth } from "../core/internal/canvas.ts";
import { useChartSelection } from "../core/internal/chartState.ts";
import type { ChartTransform } from "../core/internal/transform.ts";
import type { LinkedThing } from "../core/link.tsx";
import { chartSeriesColor, inkOn, paintCss } from "../core/paint.ts";
import type { ChartColor, ChartPaint } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import { ChartButton } from "../internal/ChartButton.tsx";
import { personAvatarTint, personColor } from "../internal/person.ts";
import { edgesIn, firstParentLine, layoutCommitGraph, shortSha } from "./commitGraph.ts";
import type { GraphCommit, CommitGraphEdge, CommitGraphNode, GraphRef } from "./commitGraph.ts";

export type {
  GraphCommit,
  CommitGraphNode,
  GraphPerson,
  GraphRef,
  GraphRefKind,
} from "./commitGraph.ts";

type CommitColorBy = "branch" | "author";

const COLOR_BY = [
  { value: "branch" as const, label: "Branch", icon: GitBranchIcon },
  { value: "author" as const, label: "Author", icon: UserIcon },
];

const ROW = 28;
/** A lane's width, and the narrowest it gets when many lanes are open. */
const LANE = 12;
const MIN_LANE = 7;
/** The graph never takes more than this share of the width. */
const GRAPH_SHARE = 0.25;
const NODE = 4.5;
const LINE = 2;
const PHONE = 640;
/** The columns after the message: the author, the short SHA, and the time. */
const AUTHOR_WIDTH = 150;
const SHA_WIDTH = 66;
const TIME_WIDTH = 64;
/** How faint a line or a node off the selected commit's first-parent line draws. */
const OFF_LINE = 0.28;

/** How wide the graph's lanes are, in pixels, for a graph `width` wide with `lanes` open at most. */
function laneWidth(width: number, lanes: number): number {
  return Math.max(MIN_LANE, Math.min(LANE, (width - LANE / 2) / Math.max(1, lanes)));
}

/** A lane's center, in pixels. */
function laneX(lane: number, width: number): number {
  return LANE / 2 + 2 + lane * width;
}

/** How a ref's badge paints: its fill and the text on it. */
interface RefBadgePaint {
  readonly fill: ChartPaint;
  readonly ink: ChartPaint;
}

/** The badge a ref draws as: the checked-out branch solid, branches in their lane's tint, tags gray. */
function refPaint(ref: GraphRef, color: ChartColor): RefBadgePaint {
  const fill: ChartPaint =
    ref.kind === "head" ? { color } : { color: ref.kind === "tag" ? "gray" : color, part: "fill" };
  return { fill, ink: inkOn(fill) };
}

/** The least of a row's message kept beside its badges, in pixels. */
const MESSAGE_MIN = 56;

const REF_ORDER = { head: 0, branch: 1, remote: 2, tag: 3 } as const;

/** A line from a commit to its parent, in pixels: out of the commit, down its lane, into the parent. */
function drawEdge(
  ctx: CanvasRenderingContext2D,
  t: ChartTransform,
  edge: CommitGraphEdge,
  lane: number,
): void {
  const y = (row: number) => t.y(row * ROW + ROW / 2);
  const from = { x: laneX(edge.fromLane, lane), y: y(edge.from) };
  const middle = laneX(edge.lane, lane);
  const to = { x: laneX(edge.toLane, lane), y: y(edge.to) };
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  let at = from;
  const curve = (x: number, toY: number) => {
    const bend = (toY - at.y) / 2;
    ctx.bezierCurveTo(at.x, at.y + bend, x, toY - bend, x, toY);
    at = { x, y: toY };
  };
  if (edge.to - edge.from === 1 && edge.fromLane !== edge.lane && edge.toLane !== edge.lane) {
    curve(to.x, to.y);
  } else {
    if (from.x !== middle) {
      curve(middle, y(edge.from + 1));
    }
    const bottom = edge.toLane === edge.lane ? to.y : y(edge.to - 1);
    if (bottom > at.y) {
      ctx.lineTo(middle, bottom);
      at = { x: middle, y: bottom };
    }
    if (to.x !== middle) {
      curve(to.x, to.y);
    }
  }
  ctx.stroke();
}

/**
 * A history, named by a `card` (a branch mark, violet, unless the card names another) or by a
 * `label` alone, drawn bare.
 */
export type CommitGraphProps = CommitGraphOwnProps & ChartCardOrLabel;

interface CommitGraphOwnProps {
  /** Newest first, every child before its parents (`git log --topo-order`). */
  commits: ReadonlyArray<GraphCommit>;
  /** What the time marks count back from. */
  now: number;
  /** A commit's own actions for its menu: open it on the code host, compare it with its parent. */
  actions?: ((commit: GraphCommit) => ReadonlyArray<Action>) | undefined;
  /** The selected commit's SHA, when the page keeps it; the graph keeps its own otherwise. */
  selected?: string | null | undefined;
  /** The commit selected to start with, by SHA, when the graph keeps its own selection. */
  initialSelected?: string | null | undefined;
  onSelect?: ((commit: GraphCommit | null) => void) | undefined;
  /** The tallest the graph grows, its branch row and detail left out; past it the rows scroll. */
  maxHeight?: number | undefined;
}

/**
 * A history as a git client draws it: branches and merges as lanes beside each commit's refs,
 * message, author, short SHA, and time mark, as text people select and copy. Lanes keep their color, merges curve in, and only
 * the rows on screen are laid out, so a history of 50,000 commits scrolls like 50. Selecting a
 * commit lights its first-parent line and shows its detail under the graph.
 */
export function CommitGraph(props: CommitGraphProps): ReactElement {
  const { commits, now, selected, onSelect, maxHeight = 480 } = props;
  const commitActions = props.actions;
  const named = resolveChartCard(props, { icon: GitBranchIcon, color: "violet" });
  const clock = useTimeClock();
  const numbers = numberFormats(clock.region);
  const rowsRef = useRef<ChartRowsHandle | null>(null);
  const [box, width] = useElementWidth<HTMLDivElement>();
  const [colorBy, setColorBy] = useState<CommitColorBy>("branch");
  const [selectedId, setOwnSelected] = useChartSelection(selected, props.initialSelected);
  const graph = useMemo(() => layoutCommitGraph(commits), [commits]);
  const { nodes, edges, rowOf } = graph;
  const line = useMemo(
    () => (selectedId ? firstParentLine(commits, rowOf, selectedId) : null),
    [commits, rowOf, selectedId],
  );

  const nodeColor = useCallback(
    (node: CommitGraphNode): ChartColor =>
      colorBy === "author"
        ? (node.commit.author.color ?? personColor(node.commit.author.name))
        : chartSeriesColor(node.color),
    [colorBy],
  );

  const phone = width > 0 && width < PHONE;
  const graphWidth = Math.ceil(
    Math.min(
      LANE * graph.lanes + LANE / 2 + 4,
      Math.max(MIN_LANE * graph.lanes + LANE / 2 + 4, width * GRAPH_SHARE),
    ),
  );
  const layout: ChartRowsLayout<CommitGraphNode, CommitGraphNode> = useCallback(
    (shown, first, frame) => {
      const lane = laneWidth(frame.width, graph.lanes);
      const toX = (px: number) => px / Math.max(1, frame.width);
      const marks: Array<ChartMark<CommitGraphNode>> = [];
      const last = first + shown.length;
      for (const edge of edgesIn(edges, first, last)) {
        const lit = !line || (edge.firstParent && line.has(nodes[edge.from]?.commit.id ?? ""));
        marks.push({
          kind: "custom",
          box: { x: 0, y: edge.from * ROW, w: 1, h: (edge.to - edge.from + 1) * ROW },
          opacity: lit ? 1 : OFF_LINE,
          fades: false,
          layer: "back",
          draw: (ctx, t, theme) => {
            ctx.strokeStyle = theme.paint({ color: chartSeriesColor(edge.color), part: "line" });
            ctx.lineWidth = LINE;
            ctx.lineCap = "round";
            drawEdge(ctx, t, edge, lane);
          },
        });
      }
      for (const node of shown) {
        const tone = nodeColor(node);
        const y = node.row * ROW + ROW / 2;
        // The selected commit's first-parent line stays bright, here and in the text beside it.
        const onLine = !line || line.has(node.commit.id);
        const merge = node.commit.parents.length > 1;
        const x = toX(laneX(node.lane, lane));
        marks.push(
          { kind: "point", x, y, r: NODE + 2, fill: "panel", fades: false },
          {
            kind: "point",
            id: node.commit.id,
            datum: node,
            x,
            y,
            r: NODE,
            fill: merge ? "panel" : { color: tone },
            stroke: merge ? { color: tone } : undefined,
            lineWidth: 2,
            opacity: onLine ? 1 : OFF_LINE,
            fades: false,
          },
        );
      }
      return marks;
    },
    [graph.lanes, edges, nodes, line, nodeColor],
  );

  const onLine = (node: CommitGraphNode) => !line || line.has(node.commit.id);
  const dimOf = (node: CommitGraphNode) => (onLine(node) ? 1 : OFF_LINE + 0.12);

  const select = (node: CommitGraphNode | null) => {
    if (selected === undefined) {
      setOwnSelected(node?.commit.id ?? null);
    }
    onSelect?.(node?.commit ?? null);
  };
  const goTo = (id: string | undefined) => {
    const row = id === undefined ? undefined : rowOf.get(id);
    const node = row === undefined ? undefined : nodes[row];
    if (row !== undefined && node) {
      select(node);
      rowsRef.current?.scrollToRow(row, "center");
    }
  };

  const describe = (node: CommitGraphNode): string => {
    const { commit } = node;
    const refs = (commit.refs ?? []).map((ref) => ref.name);
    return `${shortSha(commit.id)}: ${commit.message}, by ${commit.author.name}, ${exactLabel(commit.at, clock)}${
      commit.parents.length > 1 ? ", a merge" : ""
    }${refs.length > 0 ? `, at ${refs.join(", ")}` : ""}`;
  };
  const tooltip = (node: CommitGraphNode): ChartTip => {
    const { commit } = node;
    return {
      label: commit.message,
      items: [
        {
          id: "author",
          label: commit.author.name,
          icon: UserIcon,
          value: momentLabel(commit.at, now, clock),
        },
        {
          id: "sha",
          label: shortSha(commit.id),
          icon: commit.parents.length > 1 ? GitMergeIcon : GitCommitIcon,
          value:
            commit.parents.length > 1
              ? `Merges ${numbers.count(commit.parents.length - 1, "branch", "branches")}`
              : undefined,
        },
        ...(commit.refs ?? []).map((ref) => ({
          id: `ref:${ref.name}`,
          label: ref.name,
          icon: ref.kind === "tag" ? TagIcon : GitBranchIcon,
          color: paintCss({
            color: ref.kind === "tag" ? "gray" : chartSeriesColor(node.color),
            part: "line",
          }),
        })),
      ],
    };
  };
  const actions = (node: CommitGraphNode): ReadonlyArray<Action> => {
    const { commit } = node;
    const [firstParent, ...merged] = commit.parents;
    return [
      ...(firstParent && rowOf.has(firstParent)
        ? [
            {
              group: "primary" as const,
              label: "Go to its parent",
              icon: ArrowDownIcon,
              onSelect: () => goTo(firstParent),
            },
          ]
        : []),
      ...merged
        .filter((parent) => rowOf.has(parent))
        .map((parent) => ({
          group: "primary" as const,
          label: merged.length > 1 ? `Go to merged ${shortSha(parent)}` : "Go to the merged branch",
          icon: GitMergeIcon,
          onSelect: () => goTo(parent),
        })),
      ...(commitActions?.(commit) ?? []),
      copyAction("SHA", commit.id),
      copyAction("message", commit.message),
    ];
  };
  const head = nodes.find((node) => node.commit.refs?.some((ref) => ref.kind === "head"));
  const chartActions = (): ReadonlyArray<Action> => [
    ...(head
      ? [
          {
            group: "primary" as const,
            label: "Go to the checked-out branch",
            icon: ArrowLineUpIcon,
            onSelect: () => goTo(head.commit.id),
          },
        ]
      : []),
    colorByAction(colorBy, COLOR_BY, setColorBy),
  ];

  const branches = useMemo(
    () =>
      nodes.flatMap((node) =>
        (node.commit.refs ?? [])
          .filter((ref) => ref.kind === "head" || ref.kind === "branch")
          .map((ref) => ({ ref, node })),
      ),
    [nodes],
  );
  const authors = useMemo(
    () => new Set(commits.map((commit) => commit.author.name)).size,
    [commits],
  );
  const merges = useMemo(
    () => commits.filter((commit) => commit.parents.length > 1).length,
    [commits],
  );
  const newest = commits[0];
  const oldest = commits.at(-1);
  const summary = `${numbers.count(commits.length, "commit")} by ${numbers.count(authors, "author")}, with ${numbers.count(
    merges,
    "merge",
  )} and ${numbers.count(branches.length, "branch", "branches")}${
    newest && oldest ? `, ${timeRangeLabel(oldest.at, newest.at, clock)}` : ""
  }.`;
  const picked = selectedId ? nodes[rowOf.get(selectedId) ?? -1] : undefined;

  return (
    <ChartCardOrBare card={named.card} actions={chartActions}>
      {branches.length > 0 ? (
        <Group gap={6} wrap="wrap" aria-label="Branches">
          {branches.map(({ ref, node }) => (
            <ChartButton
              key={ref.name}
              onClick={() => goTo(node.commit.id)}
              aria-label={`Go to ${ref.name}`}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "2px 8px",
                borderRadius: "var(--mantine-radius-sm)",
                cornerShape: "squircle",
                background: paintCss({ color: chartSeriesColor(node.color), part: "fill" }),
                color: paintCss({ color: chartSeriesColor(node.color), part: "ink" }),
                fontSize: "var(--mantine-font-size-xs)",
                fontWeight: ref.kind === "head" ? 600 : 500,
              }}
            >
              <GitBranchIcon size={12} weight={ref.kind === "head" ? "bold" : "regular"} />
              {ref.name}
            </ChartButton>
          ))}
        </Group>
      ) : null}
      <div ref={box}>
        <ChartRows<CommitGraphNode, CommitGraphNode>
          ref={rowsRef}
          label={named.label}
          summary={summary}
          rows={nodes}
          rowKey={(node) => node.commit.id}
          rowHeight={ROW}
          maxHeight={maxHeight}
          width={graphWidth}
          x={{ domain: [0, 1] }}
          layout={layout}
          columns={[
            {
              id: "message",
              width: "fill",
              cell: (node) => (
                <CommitMessage
                  node={node}
                  color={chartSeriesColor(node.color)}
                  dim={!onLine(node)}
                />
              ),
            },
            {
              id: "author",
              width: phone ? 28 : AUTHOR_WIDTH,
              cell: (node) => (
                <Group gap={6} wrap="nowrap" style={{ minWidth: 0, opacity: dimOf(node) }}>
                  <AccountAvatar
                    name={node.commit.author.name}
                    src={node.commit.author.image}
                    size={18}
                    {...personAvatarTint(node.commit.author)}
                  />
                  {phone ? null : (
                    <Text fz="xs" c="dimmed" truncate>
                      {node.commit.author.name}
                    </Text>
                  )}
                </Group>
              ),
            },
            ...(phone
              ? []
              : [
                  {
                    id: "sha",
                    width: SHA_WIDTH,
                    cell: (node: CommitGraphNode) => (
                      <Text fz="xs" ff="monospace" c="dimmed" style={{ opacity: dimOf(node) }}>
                        {shortSha(node.commit.id)}
                      </Text>
                    ),
                  },
                ]),
            {
              id: "time",
              width: TIME_WIDTH,
              cell: (node) => (
                <Text
                  fz="xs"
                  c="dimmed"
                  ta="right"
                  title={exactLabel(node.commit.at, clock)}
                  style={{ flex: 1, paddingRight: 8, opacity: dimOf(node) }}
                >
                  {momentLabel(node.commit.at, now, clock)}
                </Text>
              ),
            },
          ]}
          selectableRows
          rowOf={(id) => rowOf.get(id) ?? -1}
          selected={selectedId}
          onSelect={select}
          onActivate={select}
          selectionFades={false}
          navigate={(node, direction) => {
            if (direction === "up" || direction === "down") {
              return nodes[node.row + (direction === "up" ? -1 : 1)]?.commit.id ?? null;
            }
            // A parent older than the history shown isn't a row to move to.
            const parent = node.commit.parents[direction === "left" ? 0 : 1];
            return parent !== undefined && rowOf.has(parent) ? parent : null;
          }}
          describe={describe}
          tooltip={tooltip}
          actions={actions}
          chartActions={chartActions}
          link={(node): LinkedThing => ({
            kind: "event",
            id: node.commit.id,
            label: node.commit.message,
            at: node.commit.at,
          })}
        />
      </div>
      {picked ? (
        <CommitDetail
          node={picked}
          color={chartSeriesColor(picked.color)}
          onGo={goTo}
          firstParents={line?.size ?? 0}
        />
      ) : null}
    </ChartCardOrBare>
  );
}

/** A commit's refs as badges, then its message. */
function CommitMessage({
  node,
  color,
  dim,
}: {
  node: CommitGraphNode;
  color: ChartColor;
  dim: boolean;
}): ReactElement {
  const refs = [...(node.commit.refs ?? [])].sort((a, b) => REF_ORDER[a.kind] - REF_ORDER[b.kind]);
  return (
    <Group
      gap={4}
      wrap="nowrap"
      style={{
        minWidth: 0,
        flex: 1,
        overflow: "hidden",
        paddingInline: 10,
        opacity: dim ? OFF_LINE + 0.12 : 1,
      }}
    >
      {refs.map((ref) => {
        const paint = refPaint(ref, color);
        return (
          <Text
            key={`${ref.kind}:${ref.name}`}
            span
            fz="xs"
            fw={500}
            truncate
            style={{
              flex: "0 1 auto",
              minWidth: 24,
              maxWidth: 160,
              padding: "0 6px",
              lineHeight: "17px",
              borderRadius: "var(--mantine-radius-sm)",
              cornerShape: "squircle",
              background: paintCss(paint.fill),
              color: paintCss(paint.ink),
              outline:
                ref.kind === "remote"
                  ? `1px dashed ${paintCss({ color, part: "edge" })}`
                  : undefined,
              outlineOffset: -1,
            }}
          >
            {ref.name}
          </Text>
        );
      })}
      {/* The badges give up their width first, so a narrow row keeps a few words of the message. */}
      <Text
        fz="xs"
        truncate
        style={{ flex: `1 1 ${MESSAGE_MIN}px`, minWidth: MESSAGE_MIN, paddingLeft: 2 }}
      >
        {node.commit.message}
      </Text>
    </Group>
  );
}

/** The selected commit: its author and time, its SHA, its refs, and its parents to go to. */
function CommitDetail({
  node,
  color,
  onGo,
  firstParents,
}: {
  node: CommitGraphNode;
  color: ChartColor;
  onGo: (id: string) => void;
  firstParents: number;
}): ReactElement {
  const numbers = numberFormats(useTimeClock().region);
  const { commit } = node;
  return (
    <Group gap="var(--graffiti-section-gap)" wrap="wrap" align="flex-start">
      <Group gap={10} wrap="nowrap" style={{ minWidth: 0, flex: "1 1 280px" }}>
        <AccountAvatar
          name={commit.author.name}
          src={commit.author.image}
          size={28}
          {...personAvatarTint(commit.author)}
        />
        <Stack gap={2} style={{ minWidth: 0 }}>
          <Text fz="sm" fw={600} style={{ overflowWrap: "anywhere" }}>
            {commit.message}
          </Text>
          <Group gap={6} wrap="wrap">
            <Text fz="xs" c="dimmed">
              {commit.author.name}
            </Text>
            <RelativeTime at={commit.at} verb="Committed" />
          </Group>
        </Stack>
      </Group>
      <Stack gap={4}>
        <Group gap={6} wrap="nowrap">
          <GitCommitIcon size={14} color={paintCss({ color, part: "line" })} />
          <Text fz="xs" ff="monospace">
            {commit.id}
          </Text>
        </Group>
        {commit.parents.length > 0 ? (
          <Group gap={6} wrap="wrap">
            <Text fz="xs" c="dimmed">
              {commit.parents.length > 1 ? "Parents" : "Parent"}
            </Text>
            {commit.parents.map((parent) => (
              <Anchor
                key={parent}
                component="button"
                fz="xs"
                ff="monospace"
                onClick={() => onGo(parent)}
              >
                {shortSha(parent)}
              </Anchor>
            ))}
          </Group>
        ) : null}
        <Text fz="xs" c="dimmed">
          {numbers.count(firstParents, "commit")} on its first-parent line
        </Text>
      </Stack>
    </Group>
  );
}
