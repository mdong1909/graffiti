import { changeBetween } from "../flame-chart/profile.ts";
import type { FlameNode } from "../flame-chart/profile.ts";

/** Which run's times size the bars of a differential flame graph. */
export type FlameDiffSize = "after" | "before";

/** How one stack changed between two runs. */
export interface FlameNodeChange {
  /** Its time in the run after, 0 when it didn't run then. */
  readonly after: number;
  /** Its time in the run before, 0 when it didn't run then. */
  readonly before: number;
  /** The change as a share of the larger time, -1 (gone) to 1 (new). */
  readonly change: number;
  /** Which run alone has the stack, or null when both do. */
  readonly only: FlameDiffSize | null;
}

/**
 * How every stack drawn changed: `shown` is the tree whose times size the bars (the run named by
 * `size`), and `other` is the other run's stacks by key. A stack only the drawn run has is marked
 * as new (sized by after) or gone (sized by before); the other run's own stacks have no bar.
 */
export function flameDiff(
  shown: FlameNode,
  other: ReadonlyMap<string, FlameNode>,
  size: FlameDiffSize,
): Map<string, FlameNodeChange> {
  const changes = new Map<string, FlameNodeChange>();
  const walk = (node: FlameNode) => {
    const there = other.get(node.id)?.total;
    const after = size === "after" ? node.total : (there ?? 0);
    const before = size === "after" ? (there ?? 0) : node.total;
    changes.set(node.id, {
      after,
      before,
      change: size === "after" ? changeBetween(after, there) : changeBetween(after, before),
      only: there === undefined && node.parent !== null ? size : null,
    });
    node.children.forEach(walk);
  };
  walk(shown);
  return changes;
}

/** The stacks that grew and shrank the most in time, and how many ran in one run alone. */
export interface FlameDiffSummary {
  readonly grew: { readonly node: FlameNode; readonly by: number } | null;
  readonly shrank: { readonly node: FlameNode; readonly by: number } | null;
  readonly only: number;
}

/**
 * The stack whose own time grew most and the one whose own time shrank most, by milliseconds, and
 * how many stacks only the drawn run has. Own time, so a caller isn't named for what it called.
 */
export function summarizeFlameDiff(
  shown: FlameNode,
  other: ReadonlyMap<string, FlameNode>,
  size: FlameDiffSize,
): FlameDiffSummary {
  let grew: FlameDiffSummary["grew"] = null;
  let shrank: FlameDiffSummary["shrank"] = null;
  let only = 0;
  const walk = (node: FlameNode) => {
    if (node.parent !== null) {
      const there = other.get(node.id);
      if (!there) {
        only += 1;
      }
      const self = (there?.self ?? 0) - node.self;
      const by = size === "after" ? -self : self;
      if (by > 0 && (!grew || by > grew.by)) {
        grew = { node, by };
      }
      if (by < 0 && (!shrank || by < shrank.by)) {
        shrank = { node, by };
      }
    }
    node.children.forEach(walk);
  };
  walk(shown);
  return { grew, shrank, only };
}
