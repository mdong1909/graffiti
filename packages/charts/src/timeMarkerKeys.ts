/** A moment drawn over a chart's time axis that the arrow keys can reach: a deploy, an alert. */
export interface KeyedTimeMarker {
  readonly id: string;
  readonly at: number;
}

/** Where an arrow key goes: a marker by its id, a moment by its time, or nowhere. */
export type TimeMarkerKeyTarget = { readonly marker: string } | { readonly at: number } | null;

/**
 * The arrow keys between a chart's moments and the markers drawn over them, a row above the plot:
 * up from a moment goes to the nearest marker, left and right step between markers in time, and
 * down goes back to the moment under one. `undefined` leaves a key to the chart: any key from a
 * moment but up, or up when there are no markers.
 */
export function timeMarkerKeyStep(
  markers: ReadonlyArray<KeyedTimeMarker>,
  from: { readonly marker: string } | { readonly at: number },
  direction: "left" | "right" | "up" | "down",
): TimeMarkerKeyTarget | undefined {
  const inTime = [...markers].sort((a, b) => a.at - b.at);
  if ("at" in from) {
    if (direction !== "up" || inTime.length === 0) {
      return undefined;
    }
    const nearest = inTime.reduce((best, each) =>
      Math.abs(each.at - from.at) < Math.abs(best.at - from.at) ? each : best,
    );
    return { marker: nearest.id };
  }
  const at = inTime.findIndex((each) => each.id === from.marker);
  const here = inTime[at];
  if (!here) {
    return null;
  }
  if (direction === "down") {
    return { at: here.at };
  }
  if (direction === "up") {
    return null;
  }
  const next = inTime[at + (direction === "right" ? 1 : -1)];
  return next ? { marker: next.id } : null;
}
