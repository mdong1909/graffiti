export type Point = readonly [x: number, y: number];

export type Shape = ReadonlyArray<Point>;

/** Where a point goes when it's turned clockwise around another. */
export const turnPoint = ([x, y]: Point, degrees: number, [aroundX, aroundY]: Point): Point => {
  const angle = (degrees * Math.PI) / 180;
  const across = x - aroundX;
  const down = y - aroundY;

  return [
    aroundX + across * Math.cos(angle) - down * Math.sin(angle),
    aroundY + across * Math.sin(angle) + down * Math.cos(angle),
  ];
};

/** The box around a shape. */
export const getBounds = (shape: Shape) => {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;

  // A whole map can have more points than one call to `Math.min` takes.
  for (const [x, y] of shape) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }

  return { left, top, width: right - left, height: bottom - top };
};

/** The middle of the box around a shape. */
export const getMiddle = (shape: Shape): Point => {
  const { left, top, width, height } = getBounds(shape);

  return [left + width / 2, top + height / 2];
};

/** The middle of a shape by its area, which stays inside one with a corner cut out. */
export const getCentre = (shape: Shape): Point => {
  let area = 0;
  let across = 0;
  let down = 0;

  shape.forEach(([x, y], index) => {
    const [nextX, nextY] = shape[(index + 1) % shape.length] ?? [x, y];
    const part = x * nextY - nextX * y;

    area += part;
    across += (x + nextX) * part;
    down += (y + nextY) * part;
  });

  return area === 0 ? getMiddle(shape) : [across / (3 * area), down / (3 * area)];
};

export const isInside = ([x, y]: Point, shape: Shape) =>
  shape.reduce((inside, [fromX, fromY], index) => {
    const [toX, toY] = shape[(index + 1) % shape.length] ?? [fromX, fromY];
    const crosses =
      fromY > y !== toY > y && x < ((toX - fromX) * (y - fromY)) / (toY - fromY) + fromX;

    return crosses ? !inside : inside;
  }, false);

/** A point that is always in the shape, even one with a deep corner cut out: its middle where that works. */
export const getInsidePoint = (shape: Shape): Point => {
  const centre = getCentre(shape);

  if (isInside(centre, shape)) {
    return centre;
  }

  const heights = [...new Set(shape.map(([, y]) => y))].toSorted((a, b) => a - b);

  // Between two corners' heights the sides cross a level line in pairs, with the shape inside each pair.
  const spans = heights.slice(1).flatMap((height, index) => {
    const y = (height + (heights[index] ?? height)) / 2;
    const crossings = listCrossings(shape, y);

    return crossings.flatMap((from, each) => {
      const to = crossings[each + 1];

      return each % 2 === 0 && to !== undefined ? [{ from, to, y }] : [];
    });
  });

  const widest = spans.toSorted((a, b) => b.to - b.from - (a.to - a.from))[0];

  return widest ? [(widest.from + widest.to) / 2, widest.y] : centre;
};

/** Where a shape's sides cross a level line, from left to right. */
const listCrossings = (shape: Shape, y: number) =>
  shape
    .flatMap(([fromX, fromY], index) => {
      const [toX, toY] = shape[(index + 1) % shape.length] ?? [fromX, fromY];

      return fromY > y === toY > y ? [] : [fromX + ((toX - fromX) * (y - fromY)) / (toY - fromY)];
    })
    .toSorted((a, b) => a - b);

/** Where a pin goes in a shape without covering its name: up in the right corner, if that's in it. */
export const getPinPoint = (shape: Shape): Point => {
  const { left, top, width, height } = getBounds(shape);
  const corner: Point = [left + width * 0.8, top + height * 0.2];

  return isInside(corner, shape) ? corner : getInsidePoint(shape);
};

/** What a camera sees: a slice of a circle around the way it looks. */
export const getView = ([x, y]: Point, facing: number): Shape => [
  [x, y],
  ...[-32, -16, 0, 16, 32].map((turn) => turnPoint([x, y - VIEW_LENGTH], facing + turn, [x, y])),
];

const VIEW_LENGTH = 52;

/** The lines between the lots of a row, which run from its first side to the one across. */
export const getBayLines = (row: Shape, count: number): Array<readonly [Point, Point]> => {
  const [a, b, c, d] = row;

  if (!a || !b || !c || !d) {
    return [];
  }

  return Array.from({ length: count - 1 }, (_, index) => {
    const along = (index + 1) / count;

    return [goBetween(a, b, along), goBetween(d, c, along)];
  });
};

const goBetween = ([x, y]: Point, [toX, toY]: Point, along: number): Point => [
  x + (toX - x) * along,
  y + (toY - y) * along,
];

export const toLine = (points: ReadonlyArray<Point>) =>
  `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;

export const toPath = (shape: Shape) =>
  `M${shape.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
