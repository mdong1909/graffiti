import { markId, markIdParts } from "../core/internal/markId.ts";
import type { DistributionGroup } from "../distribution/distribution.ts";
import { kernelDensity } from "../distribution/stats.ts";

/** Which part of a violin a mark is: the whole of it, or one half of a split. */
export type ViolinSide = "both" | "before" | "after";

/**
 * A violin's mark, as `onSelect` and `actions` hand it back: your group, and which half. A whole
 * violin's `id` is its group's own id, and a split half's is `violinId(group, side)`, so
 * `selected={datum.id}` finds the mark again.
 */
export interface ViolinDatum {
  readonly id: string;
  readonly group: DistributionGroup;
  readonly side: ViolinSide;
}

/**
 * A violin's mark id, from its group's own id, so a selection stays with its group when groups
 * move: the group's id for a whole violin, and the group's and the side's for a split half.
 */
export const violinId = (group: string, side: ViolinSide): string =>
  side === "both" ? group : markId("violin", group, side);

/** The group a violin's mark belongs to, from the mark's id. */
export function violinGroupOf(id: string): string {
  const [kind, group] = markIdParts(id);
  return kind === "violin" && typeof group === "string" ? group : id;
}

/** A sample's density along the value axis, from its smallest value to its largest. */
export interface ViolinShape {
  /** Points along the value axis, in the scale's space. */
  readonly at: Float64Array;
  readonly density: Float64Array;
  readonly peak: number;
}

const POINTS = 72;

/**
 * A violin's outline for a sorted sample already in the scale's space: its kernel density from
 * its first value to its last, so the shape never claims values nobody saw.
 */
export function violinShape(spaced: Float64Array, smoothing = 1): ViolinShape {
  const from = spaced[0] ?? 0;
  const to = spaced.at(-1) ?? from;
  const curve = kernelDensity(spaced, {
    from,
    to: to > from ? to : from + 1e-9,
    points: POINTS,
    smoothing,
  });
  return { at: curve.at, density: curve.density, peak: curve.peak };
}
