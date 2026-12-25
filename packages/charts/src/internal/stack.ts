/** A series' band at each point: its bottom and its top. */
export type StackBand = ReadonlyArray<readonly [bottom: number, top: number]>;

/**
 * How series share a plot: each on the ones before it from zero, the same but centered on zero so
 * no one of them sits on a flat floor, or every one from zero.
 */
export type StackShape = "stacked" | "stream" | "overlaid";

/** Each series' band by its id, the first at the bottom. A value of `null` takes no room. */
export function stackBands(
  series: ReadonlyArray<{ readonly id: string; readonly values: ArrayLike<number | null> }>,
  shape: StackShape,
): Map<string, StackBand> {
  const floor: Array<number> = [];
  if (shape === "stream") {
    for (const { values } of series) {
      for (let at = 0; at < values.length; at += 1) {
        floor[at] = (floor[at] ?? 0) - (values[at] ?? 0) / 2;
      }
    }
  }
  return new Map(
    series.map(({ id, values }) => [
      id,
      Array.from(values, (known, at) => {
        const value = known ?? 0;
        const bottom = shape === "overlaid" ? 0 : (floor[at] ?? 0);
        floor[at] = bottom + value;
        return [bottom, bottom + value] as const;
      }),
    ]),
  );
}
