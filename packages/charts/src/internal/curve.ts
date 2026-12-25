/** A point on a chart, in whatever units its axes use. */
export type ChartPoint = readonly [x: number, y: number];

const sign = (value: number) => (value < 0 ? -1 : 1);

/**
 * The slope a smooth line takes at each point, the monotone way (Steffen's method, as d3's
 * `curveMonotoneX` draws it): flat at a peak or a valley and never overshooting, so a line
 * between two equal values stays flat and no peak is drawn higher than the data.
 */
function monotoneSlopes(points: ReadonlyArray<ChartPoint>): Array<number> {
  const at = (index: number) => points[index] ?? [0, 0];
  const secant = (index: number) => {
    const [x0, y0] = at(index);
    const [x1, y1] = at(index + 1);
    return x1 === x0 ? 0 : (y1 - y0) / (x1 - x0);
  };
  const last = points.length - 1;
  const slopes = points.map((_, index) => {
    if (index === 0 || index === last) {
      return 0;
    }
    const h0 = at(index)[0] - at(index - 1)[0];
    const h1 = at(index + 1)[0] - at(index)[0];
    const s0 = secant(index - 1);
    const s1 = secant(index);
    const p = (s0 * h1 + s1 * h0) / (h0 + h1);
    return (sign(s0) + sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0;
  });
  // The ends lean the way their one segment goes, eased by the slope at its other end.
  slopes[0] = (3 * secant(0) - (slopes[1] ?? 0)) / 2;
  slopes[last] = (3 * secant(last - 1) - (slopes[last - 1] ?? 0)) / 2;
  return slopes;
}

const num = (value: number) => Number(value.toFixed(4));

/**
 * An SVG path through `points`, left to right, as a smooth line that never overshoots. Stretching
 * the drawing on either axis gives the same curve as drawing the stretched points, so a line can
 * be drawn once in its own units and scaled to any box (`preserveAspectRatio="none"`). `from` and `to`
 * draw only the part between two of the points, bent as it is in the whole, so a line's end can be
 * drawn another way.
 */
export function monotonePath(
  points: ReadonlyArray<ChartPoint>,
  { from = 0, to = points.length - 1 }: { from?: number; to?: number } = {},
): string {
  const first = points[from];
  if (!first || to < from) {
    return "";
  }
  let path = `M${num(first[0])},${num(first[1])}`;
  if (points.length === 2) {
    const [x, y] = points[to] ?? first;
    return `${path}L${num(x)},${num(y)}`;
  }
  const slopes = monotoneSlopes(points);
  for (let index = from + 1; index <= to; index++) {
    const [x0, y0] = points[index - 1] ?? first;
    const [x1, y1] = points[index] ?? first;
    const third = (x1 - x0) / 3;
    const c0x = x0 + third;
    const c0y = y0 + third * (slopes[index - 1] ?? 0);
    const c1x = x1 - third;
    const c1y = y1 - third * (slopes[index] ?? 0);
    path += `C${num(c0x)},${num(c0y)},${num(c1x)},${num(c1y)},${num(x1)},${num(y1)}`;
  }
  return path;
}

/** The same line closed down to `baseline` (where zero sits), for the area under it. */
export function areaPath(points: ReadonlyArray<ChartPoint>, baseline: number): string {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) {
    return "";
  }
  return `${monotonePath(points)}L${num(last[0])},${num(baseline)}L${num(first[0])},${num(baseline)}Z`;
}
