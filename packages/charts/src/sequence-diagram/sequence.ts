import type { Icon } from "@phosphor-icons/react";

import type { ChartColor } from "../core/paint.ts";

/** Who or what sends and receives messages in a sequence diagram: a service, an agent, a tool. */
export interface SequenceParticipant {
  readonly id: string;
  readonly label: string;
  /** Its lifeline's mark and activation bars. */
  readonly color: ChartColor;
  readonly icon?: Icon | undefined;
}

/**
 * One message between participants, at `at` milliseconds from the start. A `call` waits for a
 * `reply` that names it in `replyTo`, and the receiver is busy (an activation bar) from the call
 * to its reply; an `async` message expects none. A message to its sender is drawn as a loop.
 */
export interface SequenceMessage {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly label: string;
  readonly at: number;
  /** When it arrived, if later than it was sent: a slow network, a queue. */
  readonly arrives?: number | undefined;
  readonly kind?: "call" | "reply" | "async" | undefined;
  /** For a reply, the id of the call it answers. */
  readonly replyTo?: string | undefined;
  /** Why it failed: drawn red, for a call that errored or a reply carrying an error. */
  readonly error?: string | undefined;
  /** The trace span it belongs to, so it lights beside a linked trace. */
  readonly span?: string | undefined;
}

/** How messages are spaced down the diagram: one row each in order, or by when they were sent. */
export type SequenceSpacing = "order" | "time";

/** A message placed down the diagram, with its call or reply and how long the call took. */
export interface SequencePlacedMessage {
  readonly message: SequenceMessage;
  /** Its place in time order. */
  readonly row: number;
  /** Where it's sent and where it arrives, down the y axis. */
  readonly y: number;
  readonly arrivesY: number;
  /** For a call, its reply; for a reply, its call. */
  readonly pair: SequenceMessage | null;
  /** For a call with a reply, or a reply, how long the call took. */
  readonly duration: number | null;
}

/** A participant busy from one point down the diagram to another, `depth` calls deep. */
export interface SequenceActivation {
  readonly participant: string;
  readonly from: number;
  readonly to: number;
  readonly depth: number;
  /** The call that started it. */
  readonly call: string;
}

/** The diagram's messages in place, its activations, and how far down it runs. */
export interface SequenceLayout {
  readonly placed: ReadonlyArray<SequencePlacedMessage>;
  readonly activations: ReadonlyArray<SequenceActivation>;
  /** The y axis' extent: rows in order, or milliseconds in time. */
  readonly extent: number;
  /** The activation a call opens, if it's answered. */
  opened(call: string): SequenceActivation | undefined;
  /** The deepest activation of `participant` open at `y`, or -1 when it's idle there. */
  depthAt(participant: string, y: number): number;
}

/**
 * Places messages in time order: in `order`, message `n` sits on row `n + 0.5`, so each has a row
 * of its own; in `time`, at the millisecond it was sent. Calls pair with their replies, and each
 * answered call makes its receiver busy from the call's arrival to the reply, nested inside any
 * activation of the same participant that's still open.
 */
export function layOutSequence(
  messages: ReadonlyArray<SequenceMessage>,
  spacing: SequenceSpacing,
): SequenceLayout {
  const sorted = [...messages].sort((a, b) => a.at - b.at);
  const byId = new Map(sorted.map((message) => [message.id, message]));
  const replies = new Map<string, SequenceMessage>();
  for (const message of sorted) {
    if (message.kind === "reply" && message.replyTo !== undefined) {
      replies.set(message.replyTo, message);
    }
  }
  const end = sorted.reduce((last, message) => Math.max(last, message.arrives ?? message.at), 0);
  const yOf = (row: number, at: number) => (spacing === "order" ? row + 0.5 : at);
  const placed = sorted.map((message, row): SequencePlacedMessage => {
    const pair =
      message.kind === "reply"
        ? (byId.get(message.replyTo ?? "") ?? null)
        : (replies.get(message.id) ?? null);
    const call = message.kind === "reply" ? pair : message;
    const reply = message.kind === "reply" ? message : pair;
    return {
      message,
      row,
      y: yOf(row, message.at),
      // In order, a message arrives on its own row; in time, when it arrived.
      arrivesY: spacing === "order" ? yOf(row, message.at) : (message.arrives ?? message.at),
      pair,
      duration: call && reply ? reply.at - call.at : null,
    };
  });
  const placedById = new Map(placed.map((each) => [each.message.id, each]));
  const activations: Array<SequenceActivation> = [];
  // Each participant's activations, and each call's, so placing a message reads only its own.
  const byParticipant = new Map<string, Array<SequenceActivation>>();
  const byCall = new Map<string, SequenceActivation>();
  for (const each of placed) {
    const { message, pair } = each;
    if (message.kind === "reply" || message.kind === "async" || !pair) {
      continue;
    }
    const from = each.arrivesY;
    const to = placedById.get(pair.id)?.y ?? from;
    const own = byParticipant.get(message.to) ?? [];
    const depth = own.filter((open) => open.from <= from && open.to >= to).length;
    const activation = { participant: message.to, from, to, depth, call: message.id };
    activations.push(activation);
    own.push(activation);
    byParticipant.set(message.to, own);
    byCall.set(message.id, activation);
  }
  return {
    placed,
    activations,
    extent: spacing === "order" ? Math.max(1, sorted.length) : Math.max(end, 1),
    opened: (call) => byCall.get(call),
    depthAt: (participant, y) => {
      let depth = -1;
      for (const each of byParticipant.get(participant) ?? []) {
        if (each.from <= y && each.to >= y) {
          depth = Math.max(depth, each.depth);
        }
      }
      return depth;
    },
  };
}

/** The message the arrow keys move to: up and down in time order, left and right to its call or reply. */
export function stepMessage(
  placed: ReadonlyArray<SequencePlacedMessage>,
  from: SequenceMessage,
  direction: "left" | "right" | "up" | "down",
): string | null {
  const at = placed.findIndex((each) => each.message.id === from.id);
  if (direction === "up" || direction === "down") {
    return placed[at + (direction === "down" ? 1 : -1)]?.message.id ?? null;
  }
  return placed[at]?.pair?.id ?? null;
}
