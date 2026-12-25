import { markId, markIdParts } from "../core/internal/markId.ts";
import type { ChartDirection } from "../core/internal/sceneIndex.ts";
import type { DistributionGroup, GroupOrientation } from "../distribution/distribution.ts";
import type { BoxSummary } from "../distribution/stats.ts";

/**
 * What a box plot's mark is, as `onSelect` and `actions` hand it back: a group's box and whiskers,
 * or one of its outliers. A box's `id` is its group's own id, so `selected="api"` picks the api
 * group's box; an outlier's is `outlierId(group, index)`. Either way `selected={datum.id}` finds the
 * mark again.
 */
export type BoxPlotDatum =
  | { readonly kind: "box"; readonly id: string; readonly group: DistributionGroup }
  | {
      readonly kind: "outlier";
      readonly id: string;
      readonly group: DistributionGroup;
      /** Its place among the group's outliers, lowest first. */
      readonly index: number;
      readonly value: number;
    };

/** An outlier's mark id, from its group's own id, so a selection stays with its group when groups move. */
export const outlierId = (group: string, index: number): string => markId("outlier", group, index);

/** The group a box plot's mark belongs to, from the mark's id: a box's id is its group's. */
export function boxGroupOf(id: string): string {
  const [kind, group] = markIdParts(id);
  return kind === "outlier" && typeof group === "string" ? group : id;
}

/**
 * How far an outlier sits off its group's center line, as a share of the band: spread evenly by
 * the golden ratio, so a run of close values reads as a strip rather than one blot.
 */
export function outlierOffset(index: number): number {
  return (((index * 0.618034) % 1) - 0.5) * 0.36;
}

/**
 * The mark the arrow keys move to. Across the groups (up and down for rows, left and right for
 * columns) moves box to box in the order shown; along the values walks a group's outliers from
 * its box, lower values one way and higher the other.
 */
export function boxStep(
  datum: BoxPlotDatum,
  direction: ChartDirection,
  orientation: GroupOrientation,
  order: ReadonlyArray<number>,
  summaries: ReadonlyArray<BoxSummary | null>,
  ids: ReadonlyArray<string>,
): string | null {
  const group = ids.indexOf(datum.group.id);
  const horizontal = orientation === "horizontal";
  const across = (horizontal ? direction === "down" : direction === "right")
    ? 1
    : (horizontal ? direction === "up" : direction === "left")
      ? -1
      : 0;
  if (across !== 0) {
    const next = order[order.indexOf(group) + across];
    return next === undefined ? null : (ids[next] ?? null);
  }
  const along = (horizontal ? direction === "right" : direction === "up") ? 1 : -1;
  // The box stands among its outliers where its median would, low values before it.
  const summary = summaries[group];
  const outliers = summary?.outliers ?? [];
  const below = outliers.filter((value) => value < (summary?.median ?? 0)).length;
  const id = datum.group.id;
  const walk = [
    ...outliers.slice(0, below).map((_, index) => outlierId(id, index)),
    id,
    ...outliers.slice(below).map((_, index) => outlierId(id, below + index)),
  ];
  const at = datum.kind === "box" ? below : datum.index + (datum.index < below ? 0 : 1);
  return walk[at + along] ?? null;
}
