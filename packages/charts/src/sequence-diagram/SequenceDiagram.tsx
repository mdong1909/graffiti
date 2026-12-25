import { numberFormats } from "@graffiti/shared/format/format.js";
import type { Action } from "@graffiti/ui/actions";
import { Mark } from "@graffiti/ui/Mark";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Box, Group, Text } from "@mantine/core";
import {
  ArrowsLeftRightIcon,
  ClockIcon,
  HourglassIcon,
  ListNumbersIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import { ChartCardOrBare, resolveChartCard } from "../ChartCard.tsx";
import type { ChartCardOrLabel } from "../ChartCard.tsx";
import { ChartLegend } from "../ChartLegend.tsx";
import type { ChartLegendItem } from "../ChartLegend.tsx";
import { copyAction, zoomToAction } from "../core/actions.ts";
import { Chart } from "../core/Chart.tsx";
import type { ChartFrame, ChartTip } from "../core/Chart.tsx";
import { formatElapsed } from "../core/format.ts";
import { useElementWidth } from "../core/internal/canvas.ts";
import type { ChartView } from "../core/internal/transform.ts";
import type { LinkedThing } from "../core/link.tsx";
import { paintCss } from "../core/paint.ts";
import type { ChartMark } from "../core/scene.ts";
import { layOutSequence, stepMessage } from "./sequence.ts";
import type {
  SequencePlacedMessage,
  SequenceMessage,
  SequenceParticipant,
  SequenceSpacing,
} from "./sequence.ts";

export type { SequenceMessage, SequenceParticipant, SequenceSpacing } from "./sequence.ts";

interface SequenceDiagramOwnProps {
  /** Lifelines left to right, in the order given. */
  participants: ReadonlyArray<SequenceParticipant>;
  messages: ReadonlyArray<SequenceMessage>;
  /** The selected message's id, when the caller keeps it; the diagram keeps its own otherwise. */
  selected?: string | null | undefined;
  /** The message selected to start with, when the diagram keeps its own selection. */
  initialSelected?: string | null | undefined;
  onSelect?: ((message: SequenceMessage | null) => void) | undefined;
  /** The app's links for a message (its span in a trace, its logs), in its menu. */
  actions?: ((message: SequenceMessage) => ReadonlyArray<Action>) | undefined;
  /** How messages start out spaced: a row each in order, or by when they were sent; its menu switches. */
  initialSpacing?: SequenceSpacing | undefined;
}

/**
 * A sequence diagram's props: `card={{ title: "POST /checkout" }}` draws it in a card with its
 * mark (arrows, in cyan, unless the card names another), or `label` alone draws it bare.
 */
export type SequenceDiagramProps = SequenceDiagramOwnProps & ChartCardOrLabel;

/** A message's row, in pixels at the whole view. */
const ROW = 30;
/** The gutter left of the first lifeline, for each message's time, in pixels. */
const GUTTER = 56;
/** The narrowest a participant's column gets before the diagram scrolls sideways. */
const MIN_COLUMN = 112;
/** An activation bar's width, and how far a nested one steps right, in pixels. */
const BAR = 10;
const NEST = 4;
/** How far a message to its sender loops out, in pixels. */
const LOOP = 26;

/**
 * Messages between participants in time order: a lifeline per participant, an arrow per message
 * with its label and, for a call, how long its reply took. Calls are solid with a filled head,
 * replies dashed, messages that expect no reply open-headed, and failures red. A participant
 * answering a call draws an activation bar from the call to its reply, nested when it's called
 * again before answering. Messages sit a row each in time order, or spaced by when they were
 * sent; either way the diagram zooms down its time axis. Selecting a message lights it with its
 * call or reply, and inside a `ChartLink` a message with a `span` lights beside its trace.
 */
export function SequenceDiagram(props: SequenceDiagramProps): ReactElement {
  const { participants, messages, actions, initialSpacing = "order" } = props;
  const named = resolveChartCard(props, { icon: ArrowsLeftRightIcon, color: "cyan" });
  const numbers = numberFormats(useTimeClock().region);
  const [spacing, setSpacing] = useState<SequenceSpacing>(initialSpacing);
  const sequence = useMemo(() => layOutSequence(messages, spacing), [messages, spacing]);
  const [box, measured] = useElementWidth<HTMLDivElement>();
  const columns = participants.length;
  const width = Math.max(measured, GUTTER + columns * MIN_COLUMN);
  const unit = (width - GUTTER) / Math.max(1, columns);
  const gutter = GUTTER / unit;
  const height = Math.max(4, messages.length) * ROW;
  const columnOf = useMemo(
    () => new Map(participants.map((each, at) => [each.id, at + 0.5])),
    [participants],
  );
  const byParticipant = useMemo(
    () => new Map(participants.map((each) => [each.id, each])),
    [participants],
  );
  const placedById = useMemo(
    () => new Map(sequence.placed.map((each) => [each.message.id, each])),
    [sequence],
  );

  const layout = useCallback(
    (frame: ChartFrame) =>
      sequenceMarks({
        sequence,
        participants,
        columnOf,
        byParticipant,
        unit,
        gutter,
        pxPerY: frame.height / Math.max(Number.EPSILON, frame.view.y[1] - frame.view.y[0]),
      }),
    [sequence, participants, columnOf, byParticipant, unit, gutter],
  );
  // Times in the gutter thin out when they'd collide, so they're laid out again per zoom level.
  const detail = useCallback(
    (view: ChartView) =>
      Math.floor(Math.log2(sequence.extent / Math.max(Number.EPSILON, view.y[1] - view.y[0]))),
    [sequence.extent],
  );

  const end = sequence.placed.reduce(
    (last, each) => Math.max(last, each.message.arrives ?? each.message.at),
    0,
  );
  const failed = messages.filter((message) => message.error !== undefined).length;
  const slowest = sequence.placed.reduce<SequencePlacedMessage | null>(
    (most, each) =>
      each.message.kind !== "reply" &&
      each.duration !== null &&
      (!most || each.duration > (most.duration ?? 0))
        ? each
        : most,
    null,
  );
  const name = (id: string) => byParticipant.get(id)?.label ?? id;

  const describe = (message: SequenceMessage) => {
    const placed = placedById.get(message.id);
    const took =
      placed && placed.duration !== null
        ? message.kind === "reply"
          ? `, after ${formatElapsed(placed.duration)}`
          : `, answered in ${formatElapsed(placed.duration)}`
        : "";
    return `${name(message.from)} to ${name(message.to)}: ${message.label}, at ${formatElapsed(message.at)}${took}${message.error ? `, failed: ${message.error}` : ""}.`;
  };

  const tooltip = (message: SequenceMessage): ChartTip => {
    const placed = placedById.get(message.id);
    const from = byParticipant.get(message.from);
    const to = byParticipant.get(message.to);
    return {
      label: message.label,
      items: [
        {
          id: "route",
          label: `${from?.label ?? message.from} to ${to?.label ?? message.to}`,
          value: message.kind === "reply" ? "Reply" : message.kind === "async" ? "One way" : "Call",
          color: paintCss({ color: to?.color ?? "gray" }),
        },
        { id: "at", label: "Sent at", value: formatElapsed(message.at) },
        ...(message.arrives !== undefined && message.arrives > message.at
          ? [
              {
                id: "transit",
                label: "In transit",
                value: formatElapsed(message.arrives - message.at),
              },
            ]
          : []),
        ...(placed && placed.duration !== null
          ? [
              {
                id: "took",
                label: message.kind === "reply" ? "Call took" : "Answered in",
                value: formatElapsed(placed.duration),
              },
            ]
          : []),
        ...(message.kind !== "reply" && message.kind !== "async" && !placed?.pair
          ? [{ id: "open", label: "No reply" }]
          : []),
        ...(message.error ? [{ id: "error", label: message.error, color: paintCss("error") }] : []),
      ],
    };
  };

  const menu = (): ReadonlyArray<Action> => [
    spacing === "order"
      ? {
          group: "other",
          label: "Space by time",
          icon: ClockIcon,
          onSelect: () => setSpacing("time"),
        }
      : {
          group: "other",
          label: "Space by order",
          icon: ListNumbersIcon,
          onSelect: () => setSpacing("order"),
        },
  ];

  const messageMenu = (
    message: SequenceMessage,
    chart: { zoomTo: (extent?: { x: number; y: number; w: number; h: number }) => void },
  ): ReadonlyArray<Action> => {
    const placed = placedById.get(message.id);
    const pair = placed?.pair ? placedById.get(placed.pair.id) : undefined;
    const top = Math.min(placed?.y ?? 0, pair?.y ?? placed?.y ?? 0);
    const bottom = Math.max(placed?.arrivesY ?? 0, pair?.arrivesY ?? placed?.arrivesY ?? 0);
    const half = spacing === "order" ? 0.5 : (sequence.extent / Math.max(1, messages.length)) * 0.5;
    return [
      zoomToAction(
        () =>
          chart.zoomTo({
            x: -gutter,
            w: columns + gutter,
            y: top - half,
            h: bottom - top + half * 2,
          }),
        pair ? "Zoom to the call and its reply" : "Zoom to this",
      ),
      ...(actions?.(message) ?? []),
      copyAction("message", message.label),
      ...(message.span ? [copyAction("span ID", message.span)] : []),
    ];
  };

  return (
    <ChartCardOrBare
      card={named.card}
      end={
        <Text fz="xs" c="dimmed" style={{ fontVariantNumeric: "tabular-nums" }}>
          {formatElapsed(end)}
        </Text>
      }
      actions={menu}
    >
      <Group gap={16} wrap="wrap">
        <Group gap={6} wrap="nowrap">
          <ArrowsLeftRightIcon size={14} color={paintCss("axis")} />
          <Text fz="xs" c="dimmed">
            {numbers.count(messages.length, "message")}
          </Text>
        </Group>
        {slowest && slowest.duration !== null ? (
          <Group gap={6} wrap="nowrap">
            <HourglassIcon size={14} color={paintCss("axis")} />
            <Text fz="xs" c="dimmed">
              Slowest: {slowest.message.label}, {formatElapsed(slowest.duration)}
            </Text>
          </Group>
        ) : null}
        {failed > 0 ? (
          <Group gap={6} wrap="nowrap">
            <WarningCircleIcon size={14} color={paintCss("error")} />
            <Text fz="xs" c="dimmed">
              {numbers.count(failed, "failed", "failed")}
            </Text>
          </Group>
        ) : null}
        <ChartLegend items={LINE_LEGEND} align="start" />
      </Group>
      <div ref={box} style={{ overflowX: "auto" }}>
        <Box w={width}>
          <Box pos="relative" h={44}>
            {participants.map((each, at) => (
              <ParticipantHead
                key={each.id}
                participant={each}
                left={GUTTER + (at + 0.5) * unit}
                width={unit - 8}
              />
            ))}
          </Box>
          <Chart<SequenceMessage>
            label={named.label}
            summary={`${numbers.count(messages.length, "message")} between ${numbers.count(columns, "participant")} over ${formatElapsed(end)}${failed > 0 ? `, ${failed} failed` : ""}.${slowest && slowest.duration !== null ? ` The slowest call is ${slowest.message.label}, ${formatElapsed(slowest.duration)}.` : ""}`}
            width={width}
            height={height}
            x={{ domain: [-gutter, columns] }}
            y={{ domain: [0, sequence.extent], zoom: true, direction: "down", maxZoom: 60 }}
            drag="pan"
            layout={layout}
            detail={detail}
            describe={describe}
            tooltip={tooltip}
            selected={props.selected}
            initialSelected={props.initialSelected}
            onSelect={props.onSelect}
            actions={messageMenu}
            chartActions={menu}
            related={(message) => {
              const pair = placedById.get(message.id)?.pair;
              const call = message.kind === "reply" ? pair?.id : message.id;
              return [...(pair ? [pair.id] : []), ...(call ? [`active:${call}`] : [])];
            }}
            link={messageLink}
            navigate={(message, direction) =>
              stepMessage(sequence.placed, message, direction) ?? message.id
            }
          />
        </Box>
      </div>
    </ChartCardOrBare>
  );
}

/** A message as other charts match it: its span, so it lights beside a trace. */
function messageLink(message: SequenceMessage): LinkedThing {
  return {
    kind: "span",
    id: message.span ?? `sequence:${message.id}`,
    label: message.label,
    span: message.span,
  };
}

/** A participant's mark and name over its lifeline. */
function ParticipantHead({
  participant,
  left,
  width,
}: {
  participant: SequenceParticipant;
  left: number;
  width: number;
}): ReactElement {
  return (
    <Group
      gap={6}
      wrap="nowrap"
      justify="center"
      style={{
        position: "absolute",
        top: 0,
        left: left - width / 2,
        width,
        height: 44,
      }}
    >
      <Mark color={participant.color} icon={participant.icon} size="xs" />
      <Text fz="xs" fw={600} truncate style={{ minWidth: 0 }}>
        {participant.label}
      </Text>
    </Group>
  );
}

/** What each line means: a call, a reply, and a failure. */
const LINE_LEGEND: ReadonlyArray<ChartLegendItem> = [
  { id: "call", label: "Call", mark: { kind: "line", paint: "text", arrow: true } },
  { id: "reply", label: "Reply", mark: { kind: "line", paint: "text", arrow: true, dashed: true } },
  { id: "failed", label: "Failed", mark: { kind: "line", paint: "error", arrow: true } },
];

interface SequenceMarksInput {
  readonly sequence: ReturnType<typeof layOutSequence>;
  readonly participants: ReadonlyArray<SequenceParticipant>;
  readonly columnOf: ReadonlyMap<string, number>;
  readonly byParticipant: ReadonlyMap<string, SequenceParticipant>;
  /** Pixels per participant column. */
  readonly unit: number;
  /** The gutter's width in columns. */
  readonly gutter: number;
  /** Pixels per unit down the diagram at the view laid out for. */
  readonly pxPerY: number;
}

/** Where an arrow meets a lifeline, in columns: the near edge of its activation bar there. */
function edge(column: number, depth: number, toward: number, unit: number): number {
  if (depth < 0) {
    return column;
  }
  const center = column + (depth * NEST) / unit;
  return center + (toward * BAR) / 2 / unit;
}

function sequenceMarks(input: SequenceMarksInput): Array<ChartMark<SequenceMessage>> {
  const { sequence, participants, columnOf, byParticipant, unit, gutter, pxPerY } = input;
  const marks: Array<ChartMark<SequenceMessage>> = [];
  for (const each of participants) {
    marks.push({
      kind: "rule",
      axis: "x",
      at: columnOf.get(each.id) ?? 0,
      stroke: "grid",
      lineWidth: 1.5,
      dash: [4, 4],
      layer: "back",
    });
  }
  for (const each of sequence.activations) {
    const column = columnOf.get(each.participant) ?? 0;
    const tone = byParticipant.get(each.participant)?.color ?? "gray";
    marks.push({
      kind: "rect",
      id: `active:${each.call}`,
      x: column + (each.depth * NEST - BAR / 2) / unit,
      w: BAR / unit,
      y: each.from,
      h: Math.max(each.to - each.from, 0),
      radius: 2,
      minWidth: BAR,
      fill: { color: tone, part: "fill" },
      stroke: { color: tone, part: "edge" },
    });
  }
  // Each message's time in the gutter, skipping one that would sit on the one above.
  let lastLabel = -Infinity;
  for (const placed of sequence.placed) {
    const px = placed.y * pxPerY;
    if (px - lastLabel >= 14) {
      lastLabel = px;
      marks.push({
        kind: "text",
        x: -gutter,
        y: placed.y,
        dx: 2,
        dy: -5,
        text: formatElapsed(placed.message.at),
        fill: "axis",
        size: 10,
        layer: "back",
      });
    }
  }
  for (const placed of sequence.placed) {
    marks.push(arrowMark(placed, input));
  }
  return marks;
}

/** A message's arrow, head, and label, which keep their size in pixels as the diagram zooms. */
function arrowMark(
  placed: SequencePlacedMessage,
  input: SequenceMarksInput,
): ChartMark<SequenceMessage> {
  const { sequence, columnOf, unit, pxPerY } = input;
  const { message } = placed;
  const fromColumn = columnOf.get(message.from) ?? 0;
  const toColumn = columnOf.get(message.to) ?? 0;
  const self = message.from === message.to;
  const toward = self ? 1 : Math.sign(toColumn - fromColumn);
  // A call starts at the edge of the sender's bar; it arrives at the bar it opens.
  const opened = sequence.opened(message.id);
  const x0 = edge(fromColumn, sequence.depthAt(message.from, placed.y), toward, unit);
  const x1 = edge(
    toColumn,
    opened ? opened.depth : sequence.depthAt(message.to, placed.arrivesY),
    -toward,
    unit,
  );
  const reply = message.kind === "reply";
  // A message to its sender loops out and back, 10 pixels down at the zoom it was laid out for.
  const down = placed.y + 10 / pxPerY;
  return {
    kind: "path",
    id: message.id,
    datum: message,
    points: self
      ? [
          [x0, placed.y],
          [x0 + LOOP / unit, placed.y],
          [x0 + LOOP / unit, down],
          [x0 + 2 / unit, down],
        ]
      : [
          [x0, placed.y],
          [x1, placed.arrivesY],
        ],
    stroke: message.error === undefined ? "text" : "error",
    lineWidth: 1.25,
    dash: reply ? [4, 3] : undefined,
    arrow: reply || message.kind === "async" ? "open" : "filled",
    label: {
      text: message.label,
      after: placed.duration !== null && !reply ? formatElapsed(placed.duration) : undefined,
    },
  };
}
