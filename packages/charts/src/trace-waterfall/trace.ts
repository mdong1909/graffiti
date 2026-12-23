import type { Icon } from "@phosphor-icons/react";

import type { ChartColor } from "../core/paint.ts";

/** One span of a trace, in milliseconds since the trace started. */
export interface TraceSpan {
  readonly id: string;
  /** The span it ran under; null for the root. */
  readonly parent: string | null;
  readonly name: string;
  /** A key into the waterfall's `services`. */
  readonly service: string;
  readonly start: number;
  readonly end: number;
  /** Why it failed; a failed span draws red whatever the colors mean. */
  readonly error?: string | undefined;
  readonly attributes?: Readonly<Record<string, string>> | undefined;
}

/** How a service's spans look: its name, color, and icon. */
export interface TraceService {
  readonly label: string;
  readonly color: ChartColor;
  readonly icon: Icon;
}

/** A trace's spans indexed by parent, each list in start order. */
export type TraceChildren = ReadonlyMap<string | null, ReadonlyArray<TraceSpan>>;

/** The spans under each span, and the roots under `null`, in start order. */
export function traceChildren(spans: ReadonlyArray<TraceSpan>): TraceChildren {
  const map = new Map<string | null, Array<TraceSpan>>();
  for (const span of spans) {
    const list = map.get(span.parent);
    if (list) {
      list.push(span);
    } else {
      map.set(span.parent, [span]);
    }
  }
  for (const list of map.values()) {
    list.sort((a, b) => a.start - b.start);
  }
  return map;
}

/**
 * The spans the request waited on: from each root's end, step back through the child that ended
 * last before the moment reached, then on from that child's start, and so on down.
 */
export function criticalPath(children: TraceChildren): Set<string> {
  const path = new Set<string>();
  const stack = [...(children.get(null) ?? [])];
  for (let span = stack.pop(); span; span = stack.pop()) {
    path.add(span.id);
    let until = span.end;
    const byEnd = [...(children.get(span.id) ?? [])].sort((a, b) => b.end - a.end);
    for (const child of byEnd) {
      if (child.end <= until + 0.01) {
        stack.push(child);
        until = child.start;
      }
    }
  }
  return path;
}

/** Each span's self time: its duration less the time its children cover. */
export function selfTimes(
  spans: ReadonlyArray<TraceSpan>,
  children: TraceChildren,
): Map<string, number> {
  const times = new Map<string, number>();
  for (const span of spans) {
    let covered = 0;
    let edge = span.start;
    for (const child of children.get(span.id) ?? []) {
      const from = Math.max(edge, child.start);
      const to = Math.min(span.end, child.end);
      if (to > from) {
        covered += to - from;
        edge = to;
      }
    }
    times.set(span.id, span.end - span.start - covered);
  }
  return times;
}

/** What color means on the waterfall's bars. */
export type SpanColorBy = "service" | "duration" | "self";
