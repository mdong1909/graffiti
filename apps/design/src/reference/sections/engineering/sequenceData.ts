import type {
  SequenceMessage,
  SequenceParticipant,
} from "@graffiti/charts/sequence-diagram/SequenceDiagram.tsx";
import type { TraceSpan } from "@graffiti/charts/trace-waterfall/TraceWaterfall.tsx";
import {
  BrowserIcon,
  FileTextIcon,
  PencilSimpleIcon,
  RobotIcon,
  SparkleIcon,
  TerminalWindowIcon,
  UserIcon,
} from "@phosphor-icons/react";

import { SERVICES, TRACE_SPANS } from "./traceWaterfallData.ts";

// Made-up messages for the sequence diagram's demos: the thread page's request from the trace
// demo, read as calls between its services, and an agent fixing a test with its tools.

/** The trace's services as participants, after the browser that asked. */
export const REQUEST_PARTICIPANTS: ReadonlyArray<SequenceParticipant> = [
  { id: "browser", label: "Browser", color: "gray", icon: BrowserIcon },
  ...Object.entries(SERVICES).map(([id, service]) => ({
    id,
    label: service.label,
    color: service.color,
    icon: service.icon,
  })),
];

/**
 * The trace's spans as messages: each span whose service differs from its parent's is a call
 * from the parent's service when it starts, answered when it ends. The browser calls the root.
 */
function requestMessages(spans: ReadonlyArray<TraceSpan>): Array<SequenceMessage> {
  const byId = new Map(spans.map((span) => [span.id, span]));
  const messages: Array<SequenceMessage> = [];
  for (const span of spans) {
    const parent = span.parent === null ? undefined : byId.get(span.parent);
    const from = parent ? parent.service : "browser";
    if (parent && parent.service === span.service) {
      continue;
    }
    messages.push(
      {
        id: `${span.id}:call`,
        from,
        to: span.service,
        label: span.name,
        at: span.start,
        span: span.id,
      },
      {
        id: `${span.id}:reply`,
        from: span.service,
        to: from,
        label: span.error ? span.error : "ok",
        at: span.end,
        kind: "reply",
        replyTo: `${span.id}:call`,
        error: span.error,
        span: span.id,
      },
    );
  }
  return messages;
}

export const REQUEST_MESSAGES = requestMessages(TRACE_SPANS);

/** Someone, an agent, the model it asks, and the tools it calls. */
export const AGENT_PARTICIPANTS: ReadonlyArray<SequenceParticipant> = [
  { id: "you", label: "You", color: "gray", icon: UserIcon },
  { id: "agent", label: "Agent", color: "grape", icon: RobotIcon },
  { id: "model", label: "Model", color: "violet", icon: SparkleIcon },
  { id: "read", label: "Read", color: "blue", icon: FileTextIcon },
  { id: "bash", label: "Bash", color: "teal", icon: TerminalWindowIcon },
  { id: "edit", label: "Edit", color: "orange", icon: PencilSimpleIcon },
];

const SECOND = 1000;

/** A call and its reply, `took` milliseconds apart. */
function call(
  id: string,
  from: string,
  to: string,
  label: string,
  at: number,
  took: number,
  reply: { label: string; error?: string },
): Array<SequenceMessage> {
  return [
    { id, from, to, label, at },
    {
      id: `${id}:reply`,
      from: to,
      to: from,
      label: reply.label,
      at: at + took,
      kind: "reply",
      replyTo: id,
      error: reply.error,
    },
  ];
}

/** An agent fixing a flaky test: it reads, runs the test, edits, and runs it again. */
export const AGENT_MESSAGES: ReadonlyArray<SequenceMessage> = [
  ...call("ask", "you", "agent", "Fix the flaky sync test", 0, 61.2 * SECOND, {
    label: "Fixed: wait for the write",
  }),
  ...call("turn1", "agent", "model", "Turn 1", 0.3 * SECOND, 4.1 * SECOND, {
    label: "Read and run the test",
  }),
  ...call("read1", "agent", "read", "notes/sync.test.ts", 4.5 * SECOND, 0.2 * SECOND, {
    label: "214 lines",
  }),
  ...call("bash1", "agent", "bash", "test notes/sync", 4.8 * SECOND, 14.6 * SECOND, {
    label: "exit 1",
    error: "1 test failed: saves before closing",
  }),
  {
    id: "note1",
    from: "agent",
    to: "you",
    label: "Reproduced the failure",
    at: 19.6 * SECOND,
    kind: "async",
  },
  ...call("turn2", "agent", "model", "Turn 2", 19.8 * SECOND, 7.9 * SECOND, {
    label: "Read the store, then edit",
  }),
  ...call("read2", "agent", "read", "notes/store.ts", 27.9 * SECOND, 0.3 * SECOND, {
    label: "388 lines",
  }),
  ...call("edit1", "agent", "edit", "notes/store.ts", 28.4 * SECOND, 0.4 * SECOND, {
    label: "+6 −2",
  }),
  ...call("bash2", "agent", "bash", "test notes/sync", 29 * SECOND, 13.8 * SECOND, {
    label: "exit 0",
  }),
  ...call("bash3", "agent", "bash", "test notes --repeat 20", 43 * SECOND, 12.6 * SECOND, {
    label: "exit 0",
  }),
  ...call("turn3", "agent", "model", "Turn 3", 55.8 * SECOND, 5.2 * SECOND, {
    label: "Done",
  }),
];
