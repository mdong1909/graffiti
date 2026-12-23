import { IconContext } from "@phosphor-icons/react";
import type { Icon, IconProps } from "@phosphor-icons/react";
import { forwardRef, useContext } from "react";

/** How a brand glyph's path drawn as a line is stroked, in its own units. */
export type BrandIconStroke = {
  readonly width: number;
  readonly linecap?: "round" | "square" | undefined;
  readonly linejoin?: "round" | "bevel" | undefined;
};

/**
 * One path of a brand's glyph, filled in the current color; `evenOdd` for the even-odd fill rule.
 * With `stroke`, it's a line in the current color instead, for a glyph drawn with strokes. With
 * `opacity`, it's faded, for a glyph drawn in two tones of its one color, as Phosphor's duotone is.
 */
export type BrandIconPath = {
  readonly d: string;
  readonly evenOdd?: true | undefined;
  readonly stroke?: BrandIconStroke | undefined;
  readonly opacity?: number | undefined;
};

/**
 * A brand's one-color glyph as a Phosphor-style icon: it takes Phosphor's props, so a tool can use
 * it as its `icon`, and fills its paths in the current color, so it picks up the tool's color like
 * any other. Like Phosphor's own icons it reads `IconContext`, so a `Mark` or any other provider
 * sizes it, with its own props winning. `weight` does nothing: a brand's glyph is filled. Its view
 * box is fitted to the glyph's ink, so glyphs drawn on any box sit at Phosphor's size; the paths are
 * drawn as given. Build one through `simpleIcon` or `cloudflareProductIcon`, which say where the
 * paths come from.
 */
export function brandIcon({
  name,
  paths,
}: {
  /** The brand's name, for the component's display name. */
  name: string;
  paths: ReadonlyArray<BrandIconPath>;
}): Icon {
  const viewBox = brandViewBox(paths);
  const BrandIcon = forwardRef<SVGSVGElement, IconProps>(function BrandIcon(
    { size, color, weight: _weight, mirrored, alt, children, ...props },
    ref,
  ) {
    const {
      size: contextSize,
      color: contextColor = "currentColor",
      weight: _contextWeight,
      mirrored: contextMirrored = false,
      ...contextProps
    } = useContext(IconContext);
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={viewBox}
        width={size ?? contextSize}
        height={size ?? contextSize}
        fill={color ?? contextColor}
        transform={(mirrored ?? contextMirrored) ? "scale(-1, 1)" : undefined}
        role={alt ? "img" : undefined}
        aria-hidden={alt ? undefined : true}
        {...contextProps}
        {...props}
      >
        {alt && <title>{alt}</title>}
        {children}
        {paths.map(({ d, evenOdd, stroke, opacity }) =>
          stroke ? (
            <path
              key={d}
              d={d}
              fill="none"
              stroke={color ?? contextColor}
              strokeWidth={stroke.width}
              strokeLinecap={stroke.linecap}
              strokeLinejoin={stroke.linejoin}
              opacity={opacity}
            />
          ) : (
            <path key={d} d={d} fillRule={evenOdd ? "evenodd" : undefined} opacity={opacity} />
          ),
        )}
      </svg>
    );
  });
  BrandIcon.displayName = `${name.replaceAll(/\W/g, "")}Icon`;
  return BrandIcon;
}

/**
 * Brand glyphs come on boxes of every size and margin (Simple Icons fill their 24-unit box edge to
 * edge), so each is fitted to Phosphor's live area by its shape, as Phosphor sizes its own glyphs.
 * A round mark spans 13/16 of the box (208 of 256 units, the circle keyline's outer edge, which
 * Phosphor's GitLab and Slack logos reach); a mark whose ink fills its corners spans 3/4 (32–224,
 * Phosphor's filled square). Between the two, the span follows how far the ink reaches toward the
 * corners.
 */
const ROUND_SPAN = 13 / 16;
const SQUARE_SPAN = 3 / 4;

/**
 * The viewBox that centers the ink of a glyph's paths at the span its shape calls for, as
 * `brandIcon` draws them. A brand's full-color icon uses it with its outline's paths, so it draws at
 * the size its one-color glyph does.
 */
export function brandViewBox(paths: ReadonlyArray<string | BrandIconPath>): string {
  // Each path on its own: a path's first `m` is absolute, whatever came before it. A line's ink
  // reaches half its width past its center line.
  const points = paths.flatMap((path) => {
    const { d, stroke } = typeof path === "string" ? { d: path, stroke: undefined } : path;
    const half = (stroke?.width ?? 0) / 2;
    return pathPoints(d).flatMap(([x, y]): Array<Point> =>
      half
        ? [
            [x - half, y - half],
            [x + half, y + half],
          ]
        : [[x, y]],
    );
  });
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const [cx, cy] = [(minX + maxX) / 2, (minY + maxY) / 2];
  const half = Math.max(maxX - minX, maxY - minY) / 2;
  // 1 when no ink reaches past the circle around the mark, √2 when it fills a square's corners.
  const reach = Math.max(...points.map(([x, y]) => Math.hypot(x - cx, y - cy))) / half;
  const corners = (reach - 1) / (Math.SQRT2 - 1);
  const side = (2 * half) / (ROUND_SPAN - corners * (ROUND_SPAN - SQUARE_SPAN));
  return [cx - side / 2, cy - side / 2, side, side].map((n) => Number(n.toFixed(3))).join(" ");
}

type Point = [x: number, y: number];

/** Points along an SVG path's outline: where each segment ends, and samples along curves and arcs. */
function pathPoints(d: string): Array<Point> {
  const points: Array<Point> = [];
  let at = 0;
  const skip = () => {
    while (at < d.length && /[\s,]/.test(d.charAt(at))) {
      at++;
    }
  };
  const num = () => {
    skip();
    const match = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/i.exec(d.slice(at));
    if (!match) {
      throw new Error(`Can't read the path at ${d.slice(at, at + 12)}`);
    }
    at += match[0].length;
    return Number(match[0]);
  };
  const flag = () => {
    skip();
    return d.charAt(at++) === "1";
  };
  const sample = (curve: (t: number) => Point) => {
    for (let step = 1; step < 24; step++) {
      points.push(curve(step / 24));
    }
  };
  let [x, y, startX, startY, controlX, controlY] = [0, 0, 0, 0, 0, 0];
  let command = "";
  let previous = "";
  for (skip(); at < d.length; skip()) {
    if (/[a-z]/i.test(d.charAt(at))) {
      command = d.charAt(at++);
    }
    const kind = command.toUpperCase();
    const [ox, oy] = command === kind ? [0, 0] : [x, y];
    const reflect = (after: string): Point =>
      after.includes(previous) ? [2 * x - controlX, 2 * y - controlY] : [x, y];
    let control: Point = [x, y];
    let end: Point;
    if (kind === "Z") {
      end = [startX, startY];
    } else if (kind === "M" || kind === "L") {
      end = [ox + num(), oy + num()];
      if (kind === "M") {
        [startX, startY] = end;
        command = command === "M" ? "L" : "l";
      }
    } else if (kind === "H") {
      end = [ox + num(), y];
    } else if (kind === "V") {
      end = [x, oy + num()];
    } else if (kind === "C" || kind === "S") {
      const first: Point = kind === "C" ? [ox + num(), oy + num()] : reflect("CS");
      control = [ox + num(), oy + num()];
      end = [ox + num(), oy + num()];
      sample(cubic([x, y], first, control, end));
    } else if (kind === "Q" || kind === "T") {
      control = kind === "Q" ? [ox + num(), oy + num()] : reflect("QT");
      end = [ox + num(), oy + num()];
      sample(quadratic([x, y], control, end));
    } else {
      const [rx, ry, rotation, large, sweep] = [num(), num(), num(), flag(), flag()];
      end = [ox + num(), oy + num()];
      sample(arc([x, y], rx, ry, rotation, large, sweep, end));
    }
    [x, y] = end;
    [controlX, controlY] = control;
    previous = kind;
    points.push(end);
  }
  return points;
}

function cubic(p0: Point, p1: Point, p2: Point, p3: Point) {
  return (t: number): Point => {
    const u = 1 - t;
    const along = (i: 0 | 1) =>
      u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i];
    return [along(0), along(1)];
  };
}

function quadratic(p0: Point, p1: Point, p2: Point) {
  return (t: number): Point => {
    const u = 1 - t;
    const along = (i: 0 | 1) => u * u * p0[i] + 2 * u * t * p1[i] + t * t * p2[i];
    return [along(0), along(1)];
  };
}

/** An SVG arc as a curve over 0–1, from its endpoint form (SVG 1.1, appendix F.6.5). */
function arc(
  [x1, y1]: Point,
  rxIn: number,
  ryIn: number,
  rotation: number,
  large: boolean,
  sweep: boolean,
  [x2, y2]: Point,
) {
  const phi = (rotation * Math.PI) / 180;
  const [cos, sin] = [Math.cos(phi), Math.sin(phi)];
  const [dx, dy] = [(x1 - x2) / 2, (y1 - y2) / 2];
  const [x1p, y1p] = [cos * dx + sin * dy, -sin * dx + cos * dy];
  const scale = Math.max(1, Math.hypot(x1p / rxIn, y1p / ryIn));
  const [rx, ry] = [rxIn * scale, ryIn * scale];
  const spread = (rx * y1p) ** 2 + (ry * x1p) ** 2;
  const coef =
    spread === 0
      ? 0
      : (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, ((rx * ry) ** 2 - spread) / spread));
  const [cxp, cyp] = [(coef * rx * y1p) / ry, (-coef * ry * x1p) / rx];
  const [cx, cy] = [cos * cxp - sin * cyp + (x1 + x2) / 2, sin * cxp + cos * cyp + (y1 + y2) / 2];
  const start = Math.atan2((y1p - cyp) / ry, (x1p - cxp) / rx);
  let delta = Math.atan2((-y1p - cyp) / ry, (-x1p - cxp) / rx) - start;
  if (sweep && delta < 0) {
    delta += 2 * Math.PI;
  }
  if (!sweep && delta > 0) {
    delta -= 2 * Math.PI;
  }
  return (t: number): Point => {
    const angle = start + delta * t;
    const [ex, ey] = [rx * Math.cos(angle), ry * Math.sin(angle)];
    return [cos * ex - sin * ey + cx, sin * ex + cos * ey + cy];
  };
}
