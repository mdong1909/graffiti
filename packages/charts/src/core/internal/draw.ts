import type { Icon } from "@phosphor-icons/react";

import { areaPath, monotonePath } from "../../internal/curve.ts";
import type { ChartPoint } from "../../internal/curve.ts";
import { inkOn, linePaint } from "../paint.ts";
import type { ChartPaint } from "../paint.ts";
import { pathStretches } from "../scene.ts";
import type { ChartCard, ChartMark, ChartPath, ChartPointMark, ChartRect } from "../scene.ts";
import { PATH_LABEL, loopsBack, pixelLine, rectPixels } from "./sceneIndex.ts";
import type { ChartTheme } from "./theme.ts";
import type { ChartTransform } from "./transform.ts";

/** Icons and photos as images a canvas can draw, or null until they've loaded. */
export interface ChartPictures {
  icon(icon: Icon, color: string): CanvasImageSource | null;
  photo(src: string): CanvasImageSource | null;
}

/** What a draw pass needs beyond the marks. */
export interface ChartDrawContext {
  readonly transform: ChartTransform;
  readonly theme: ChartTheme;
  /** Ids lit by hover, selection, or a linked chart; everything else that fades is faded. */
  readonly lit: ReadonlySet<string> | null;
  readonly pictures: ChartPictures;
}

/** How faint a mark is while something else is lit. */
export const FADED_OPACITY = 0.28;

/** A rectangle with squircle corners, like every corner in the app. */
export function squircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  if (radius < 1) {
    ctx.rect(x, y, w, h);
    return;
  }
  // A squircle starts its curve further from the corner than a circle and pulls in tighter.
  const reach = Math.min(radius * 1.28, w / 2, h / 2);
  const pull = radius * 0.18;
  ctx.moveTo(x + reach, y);
  ctx.lineTo(x + w - reach, y);
  ctx.bezierCurveTo(x + w - pull, y, x + w, y + pull, x + w, y + reach);
  ctx.lineTo(x + w, y + h - reach);
  ctx.bezierCurveTo(x + w, y + h - pull, x + w - pull, y + h, x + w - reach, y + h);
  ctx.lineTo(x + reach, y + h);
  ctx.bezierCurveTo(x + pull, y + h, x, y + h - pull, x, y + h - reach);
  ctx.lineTo(x, y + reach);
  ctx.bezierCurveTo(x, y + pull, x + pull, y, x + reach, y);
  ctx.closePath();
}

/**
 * Text inside the plot, the one way every label there is drawn: in `ink`, from `inkOn` (on a
 * mark, `inkOn(fill)`, which reads on that fill; over the plot, `inkOn(undefined)` for the text
 * color or `inkOn(undefined, true)` for the axis'), ringed in `halo` where it sits over the plot
 * (`"panel"`), so a line or a mark crossing it never crosses it out.
 */
export function drawInsideText(
  ctx: CanvasRenderingContext2D,
  theme: ChartTheme,
  text: string,
  x: number,
  y: number,
  ink: ChartPaint,
  halo?: ChartPaint,
): void {
  if (halo) {
    ctx.lineJoin = "round";
    ctx.lineWidth = 3;
    ctx.strokeStyle = theme.paint(halo);
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = theme.paint(linePaint(ink));
  ctx.fillText(text, x, y);
}

const fitted = new Map<string, string>();

/** `text` cut with an ellipsis to fit `max` pixels in the context's current font; empty when nothing fits. */
export function fitText(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (max < 8) {
    return "";
  }
  const key = `${ctx.font}|${Math.floor(max)}|${text}`;
  const known = fitted.get(key);
  if (known !== undefined) {
    return known;
  }
  let result = text;
  if (ctx.measureText(text).width > max) {
    let low = 0;
    let high = text.length;
    while (low < high) {
      const middle = Math.ceil((low + high) / 2);
      if (ctx.measureText(`${text.slice(0, middle)}…`).width <= max) {
        low = middle;
      } else {
        high = middle - 1;
      }
    }
    result = low === 0 ? "" : `${text.slice(0, low)}…`;
  }
  if (fitted.size > 20_000) {
    fitted.clear();
  }
  fitted.set(key, result);
  return result;
}

const fonts = new WeakMap<ChartTheme, Map<string, string>>();

/** The font for a mark's text, built once per theme. */
export function chartFont(
  theme: ChartTheme,
  font: "ui" | "mono" = "ui",
  weight = 400,
  size = theme.fontSize,
): string {
  let known = fonts.get(theme);
  if (!known) {
    known = new Map();
    fonts.set(theme, known);
  }
  const key = `${font}|${weight}|${size}`;
  let value = known.get(key);
  if (value === undefined) {
    value = `${weight} ${size}px ${font === "mono" ? theme.mono : theme.font}`;
    known.set(key, value);
  }
  return value;
}

/** No dash, set without making an array per mark. */
const SOLID: ReadonlyArray<number> = [];

/** Diagonal stripes over a box in the current stroke: a line every `every` pixels, at `alpha`. */
export function stripes(
  ctx: CanvasRenderingContext2D,
  { x, y, w, h }: { x: number; y: number; w: number; h: number },
  { every, alpha }: { every: number; alpha: number } = { every: 5, alpha: 0.35 },
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.globalAlpha *= alpha;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let at = x - h; at < x + w; at += every) {
    ctx.moveTo(at, y + h);
    ctx.lineTo(at + h, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawRect<D>(ctx: CanvasRenderingContext2D, mark: ChartRect<D>, c: ChartDrawContext): void {
  const { theme } = c;
  const box = rectPixels(mark, c.transform);
  if (box.x > c.transform.width || box.x + box.w < 0) {
    return;
  }
  const radius = mark.radius ?? 0;
  ctx.beginPath();
  squircle(ctx, box.x, box.y, box.w, box.h, radius);
  if (mark.fill) {
    ctx.fillStyle = theme.paint(mark.fill);
    ctx.fill();
  }
  if (mark.hatch) {
    ctx.strokeStyle = theme.paint(linePaint(mark.stroke ?? inkOn(mark.fill)));
    stripes(ctx, box);
  }
  if (mark.stroke) {
    ctx.strokeStyle = theme.paint(linePaint(mark.stroke));
    ctx.lineWidth = mark.lineWidth ?? 1;
    ctx.beginPath();
    squircle(ctx, box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1, radius);
    ctx.stroke();
  }
  const label = mark.label;
  if (!label) {
    return;
  }
  ctx.font = chartFont(theme, label.font, label.weight);
  const pad = 6;
  // Keeps the label on screen when the rect starts off its left edge.
  const left = Math.max(box.x, 0);
  const room = Math.min(box.x + box.w, c.transform.width) - left - pad * 2;
  const text = room >= theme.labelMin - pad * 2 ? fitText(ctx, label.text, room) : "";
  const middle = box.y + box.h / 2;
  if (text) {
    ctx.textAlign = label.align === "center" ? "center" : "left";
    drawInsideText(
      ctx,
      theme,
      text,
      label.align === "center" ? left + pad + room / 2 : left + pad,
      middle,
      label.ink ?? inkOn(mark.fill),
    );
  }
  if (label.after && text !== label.text) {
    ctx.fillStyle = theme.paint("axis");
    ctx.textAlign = "left";
    ctx.fillText(label.after, box.x + box.w + 4, middle);
  }
}

function drawPoint<D>(
  ctx: CanvasRenderingContext2D,
  mark: ChartPointMark<D>,
  c: ChartDrawContext,
): void {
  const { theme } = c;
  const x = c.transform.x(mark.x);
  const y = c.transform.y(mark.y);
  const r = mark.r;
  if (x + r < 0 || x - r > c.transform.width) {
    return;
  }
  ctx.beginPath();
  switch (mark.shape ?? "dot") {
    case "diamond":
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r, y);
      ctx.closePath();
      break;
    case "square":
      squircle(ctx, x - r, y - r, r * 2, r * 2, r * 0.5);
      break;
    default:
      ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  const ring = mark.shape === "ring";
  if (mark.fill && !ring) {
    // A pale icon can't be read on the bright shade.
    ctx.fillStyle = theme.paint(mark.icon ? linePaint(mark.fill) : mark.fill);
    ctx.fill();
  }
  if (mark.stroke || ring) {
    ctx.strokeStyle = theme.paint(linePaint(mark.stroke ?? mark.fill ?? "text"));
    ctx.lineWidth = mark.lineWidth ?? 1.5;
    ctx.stroke();
  }
  if (mark.photo) {
    const photo = c.pictures.photo(mark.photo);
    if (photo) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r - 1, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(photo, x - r + 1, y - r + 1, (r - 1) * 2, (r - 1) * 2);
      ctx.restore();
    }
  } else if (mark.icon) {
    const image = c.pictures.icon(mark.icon, theme.paint(linePaint(mark.iconPaint ?? "panel")));
    if (image) {
      const size = Math.round(r * 1.25);
      ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
    }
  }
}

/** A line through pixel points as SVG path data, in the curve asked for. */
function linePath(points: ReadonlyArray<ChartPoint>, curve: ChartPath<unknown>["curve"]): string {
  if (curve === "monotone") {
    return monotonePath(points);
  }
  if (curve === "bezier") {
    return points
      .map(([x, y], at) => `${at === 0 ? "M" : at % 3 === 1 ? "C" : ""}${x},${y}`)
      .join(" ");
  }
  if (curve === "step") {
    return points.map(([x, y], at) => (at === 0 ? `M${x},${y}` : `H${x}V${y}`)).join("");
  }
  return points.map(([x, y], at) => `${at === 0 ? "M" : "L"}${x},${y}`).join("");
}

/** A path mark's shapes in pixels: its line, and its area when it's closed. */
interface PathShapes {
  readonly transform: ChartTransform;
  readonly line: Path2D;
  readonly area: Path2D | null;
}

const pathShapes = new WeakMap<ChartPath<unknown>, PathShapes>();

/**
 * A path mark's `Path2D`s, kept for the transform they were built for, so a redraw that isn't a
 * zoom (what's lit changed) and the overlay's outline build no path again.
 */
function shapesOf<D>(mark: ChartPath<D>, t: ChartTransform): PathShapes | null {
  const known = pathShapes.get(mark);
  if (known?.transform === t) {
    return known;
  }
  const line = pixelLine(mark.points, t);
  if (line.length === 0) {
    return null;
  }
  const { close } = mark;
  const along = close && "along" in close ? pixelLine(close.along, t) : [];
  let lines = "";
  let areas = "";
  for (const stretch of pathStretches(mark, line, along)) {
    const d = linePath(stretch.line, mark.curve);
    // One point alone draws as a dot, by the line's round ends.
    lines += stretch.line.length === 1 ? `${d}h0` : d;
    if (close && "baseline" in close) {
      areas +=
        mark.curve === "monotone"
          ? areaPath(stretch.line, t.y(close.baseline))
          : `${d}V${t.y(close.baseline)}H${stretch.line[0]?.[0] ?? 0}Z`;
    } else if (close) {
      areas += `${d}${linePath(stretch.back.toReversed(), mark.curve).replace(/^M/, "L")}Z`;
    }
  }
  const shapes = {
    transform: t,
    line: new Path2D(lines),
    area: close ? new Path2D(areas) : null,
  };
  pathShapes.set(mark, shapes);
  return shapes;
}

function drawPath<D>(ctx: CanvasRenderingContext2D, mark: ChartPath<D>, c: ChartDrawContext): void {
  const { theme } = c;
  const shapes = shapesOf(mark, c.transform);
  if (!shapes) {
    return;
  }
  if (mark.fill && shapes.area) {
    ctx.fillStyle = theme.paint(mark.fill);
    // `fill` here is the canvas', not an array's.
    ctx.fill(shapes.area);
  }
  if (mark.stroke) {
    ctx.strokeStyle = theme.paint(linePaint(mark.stroke));
    ctx.lineWidth = mark.lineWidth ?? 1.5;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke(shapes.line);
  }
  if (mark.arrow || mark.label) {
    const line = pixelLine(mark.points, c.transform);
    if (mark.arrow) {
      drawArrowhead(
        ctx,
        line,
        mark.arrow,
        mark.lineWidth ?? 1.5,
        theme.paint(linePaint(mark.stroke ?? "text")),
      );
    }
    if (mark.label) {
      drawPathLabel(ctx, line, mark, c);
    }
  }
}

/** The head at a line's last point, along its last stretch, sized to the line. */
function drawArrowhead(
  ctx: CanvasRenderingContext2D,
  line: ReadonlyArray<ChartPoint>,
  style: "filled" | "open",
  lineWidth: number,
  color: string,
): void {
  const [x, y] = line.at(-1) ?? [0, 0];
  // The last point that isn't the tip, so a Bézier whose last control sits on its end still points.
  const from = line.findLast(([px, py]) => px !== x || py !== y) ?? [x - 1, y];
  const angle = Math.atan2(y - from[1], x - from[0]);
  const size = 5 + lineWidth * 2;
  ctx.setLineDash(SOLID);
  ctx.beginPath();
  ctx.moveTo(x - size * Math.cos(angle - 0.46), y - size * Math.sin(angle - 0.46));
  ctx.lineTo(x, y);
  ctx.lineTo(x - size * Math.cos(angle + 0.46), y - size * Math.sin(angle + 0.46));
  if (style === "filled") {
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawPathLabel<D>(
  ctx: CanvasRenderingContext2D,
  line: ReadonlyArray<ChartPoint>,
  mark: ChartPath<D>,
  c: ChartDrawContext,
): void {
  const { theme } = c;
  const label = mark.label;
  if (!label) {
    return;
  }
  const [x0, y0] = line[0] ?? [0, 0];
  const [x1, y1] = line.at(-1) ?? [0, 0];
  const loop = loopsBack(line);
  const right = line.reduce((most, [x]) => Math.max(most, x), x0);
  const start = right + 6;
  const room = loop ? c.transform.width - start - 4 : Math.abs(x1 - x0) - 12;
  const after = label.after ? ` ${label.after}` : "";
  ctx.font = chartFont(theme, "ui", 400);
  const afterWidth = after ? ctx.measureText(after).width : 0;
  ctx.font = chartFont(theme, "ui", 500);
  const text = fitText(ctx, label.text, room - afterWidth);
  if (!text) {
    return;
  }
  const width = ctx.measureText(text).width + afterWidth;
  const left = loop ? start : (x0 + x1) / 2 - width / 2;
  const baseline = loop
    ? (line.reduce((least, [, y]) => Math.min(least, y), y0) +
        line.reduce((most, [, y]) => Math.max(most, y), y0)) /
      2
    : Math.min(y0, y1) - PATH_LABEL.gap;
  ctx.textBaseline = loop ? "middle" : "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = theme.paint(linePaint(mark.stroke ?? "text"));
  ctx.fillText(text, left, baseline);
  if (after) {
    ctx.font = chartFont(theme, "ui", 400);
    ctx.fillStyle = theme.paint("axis");
    ctx.fillText(after, left + width - afterWidth, baseline);
  }
  ctx.textBaseline = "middle";
}

/** How far into a card its icon or dot sits, and its title and detail start, in its own pixels. */
const CARD = { lead: 16, start: 30, pad: 10, icon: 14, dot: 4, endDot: 13.5 } as const;

function drawCard<D>(ctx: CanvasRenderingContext2D, mark: ChartCard<D>, c: ChartDrawContext): void {
  const { transform: t, theme } = c;
  const k = t.kx;
  const left = t.x(mark.x);
  if (left > t.width || left + mark.w * k < 0) {
    return;
  }
  const { w, h } = mark;
  const size = theme.fontSize;
  ctx.save();
  ctx.translate(left, t.y(mark.y));
  ctx.scale(k, k);
  ctx.beginPath();
  squircle(ctx, 0, 0, w, h, theme.radius * 2);
  if (mark.fill) {
    ctx.fillStyle = theme.paint(mark.fill);
    ctx.fill();
  }
  if (mark.stroke) {
    ctx.strokeStyle = theme.paint(linePaint(mark.stroke));
    ctx.lineWidth = mark.lineWidth ?? 1;
    ctx.stroke();
  }
  const detailed = mark.detail !== undefined || mark.detailEnd !== undefined;
  const first = detailed ? h / 2 - size * 0.55 : h / 2;
  const endDot = mark.icon !== undefined && mark.dot !== undefined;
  if (mark.icon) {
    const image = c.pictures.icon(mark.icon, theme.paint(linePaint(mark.iconPaint ?? "text")));
    if (image) {
      ctx.drawImage(image, CARD.lead - CARD.icon / 2, first - CARD.icon / 2, CARD.icon, CARD.icon);
    }
  }
  if (mark.dot) {
    ctx.beginPath();
    ctx.arc(endDot ? w - CARD.endDot : CARD.lead, first, CARD.dot, 0, Math.PI * 2);
    ctx.fillStyle = theme.paint(mark.dot);
    ctx.fill();
  }
  ctx.textAlign = "left";
  ctx.font = chartFont(theme, mark.font, 600, size + 1);
  ctx.fillStyle = theme.paint(mark.ink ?? "text");
  ctx.fillText(
    fitText(ctx, mark.title, w - CARD.start - (endDot ? CARD.endDot + CARD.pad : 8)),
    CARD.start,
    first,
  );
  if (detailed) {
    const second = h / 2 + size * 0.85;
    // A line with something at its end runs the card's width; one without sits under the title.
    const start = mark.detailEnd ? CARD.pad : CARD.start;
    let room = w - start - CARD.pad;
    ctx.font = chartFont(theme, "ui", 400, size);
    ctx.fillStyle = theme.paint(mark.ink ?? "axis");
    if (mark.detailEnd) {
      ctx.textAlign = "right";
      ctx.fillText(mark.detailEnd, w - CARD.pad, second);
      ctx.textAlign = "left";
      room -= ctx.measureText(mark.detailEnd).width + 8;
    }
    if (mark.detail) {
      ctx.fillText(fitText(ctx, mark.detail, room), start, second);
    }
  }
  ctx.restore();
}

/** Draws one mark in the current transform. */
export function drawMark<D>(
  ctx: CanvasRenderingContext2D,
  mark: ChartMark<D>,
  c: ChartDrawContext,
): void {
  const { transform: t, theme } = c;
  const faded =
    c.lit !== null &&
    (mark.fades ?? mark.id !== undefined) &&
    !(mark.id !== undefined && c.lit.has(mark.id));
  const alpha = (mark.opacity ?? 1) * (faded ? FADED_OPACITY : 1);
  ctx.globalAlpha = alpha;
  ctx.setLineDash(mark.dash ?? SOLID);
  switch (mark.kind) {
    case "rect":
      drawRect(ctx, mark, c);
      break;
    case "point":
      drawPoint(ctx, mark, c);
      break;
    case "path":
      drawPath(ctx, mark, c);
      break;
    case "card":
      drawCard(ctx, mark, c);
      break;
    case "rule": {
      ctx.strokeStyle = theme.paint(linePaint(mark.stroke ?? "grid"));
      ctx.lineWidth = mark.lineWidth ?? 1;
      ctx.beginPath();
      if (mark.axis === "x") {
        const x = Math.round(t.x(mark.at)) + 0.5;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, t.height);
      } else {
        const y = Math.round(t.y(mark.at)) + 0.5;
        ctx.moveTo(0, y);
        ctx.lineTo(t.width, y);
      }
      ctx.stroke();
      if (mark.label) {
        ctx.setLineDash(SOLID);
        ctx.font = chartFont(theme);
        ctx.fillStyle = theme.paint(mark.fill ?? "axis");
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        if (mark.axis === "x") {
          ctx.fillText(mark.label, t.x(mark.at) + 4, 2);
        } else {
          ctx.fillText(mark.label, 2, t.y(mark.at) + 2);
        }
        ctx.textBaseline = "middle";
      }
      break;
    }
    case "text": {
      ctx.font = chartFont(theme, mark.font, mark.weight, mark.size);
      ctx.textAlign = mark.align ?? "left";
      const text = mark.maxWidth === undefined ? mark.text : fitText(ctx, mark.text, mark.maxWidth);
      const x = t.x(mark.x) + (mark.dx ?? 0);
      const y = t.y(mark.y) + (mark.dy ?? 0);
      drawInsideText(ctx, theme, text, x, y, mark.fill ?? "text", mark.halo ? "panel" : undefined);
      break;
    }
    case "custom":
      ctx.save();
      mark.draw(ctx, t, theme, c.pictures);
      ctx.restore();
      break;
    case "indexed":
      if (mark.draw) {
        ctx.save();
        mark.draw(ctx, t, theme, c.pictures);
        ctx.restore();
      }
      break;
  }
  ctx.globalAlpha = 1;
}

/** Draws the marks at `indices`, in order. */
export function drawMarks<D>(
  ctx: CanvasRenderingContext2D,
  marks: ReadonlyArray<ChartMark<D>>,
  indices: Iterable<number>,
  c: ChartDrawContext,
): void {
  ctx.textBaseline = "middle";
  for (const index of indices) {
    const mark = marks[index];
    if (mark) {
      drawMark(ctx, mark, c);
    }
  }
  ctx.setLineDash(SOLID);
}

/**
 * Outlines a mark, for the hovered, selected, or focused one, drawn on the overlay; for an indexed
 * mark, its part `id`.
 */
export function outlineMark<D>(
  ctx: CanvasRenderingContext2D,
  mark: ChartMark<D>,
  c: ChartDrawContext,
  paint: ChartPaint,
  width: number,
  id?: string,
): void {
  const { transform: t, theme } = c;
  ctx.strokeStyle = theme.paint(paint);
  ctx.lineWidth = width;
  ctx.setLineDash(SOLID);
  ctx.beginPath();
  switch (mark.kind) {
    case "rect": {
      const box = rectPixels(mark, t);
      squircle(
        ctx,
        box.x - width / 2,
        box.y - width / 2,
        box.w + width,
        box.h + width,
        (mark.radius ?? 0) + width / 2,
      );
      ctx.stroke();
      break;
    }
    case "point":
      ctx.arc(t.x(mark.x), t.y(mark.y), mark.r + width, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case "card":
      squircle(
        ctx,
        t.x(mark.x) - width / 2,
        t.y(mark.y) - width / 2,
        mark.w * t.kx + width,
        mark.h * t.kx + width,
        theme.radius * 2 * t.kx + width / 2,
      );
      ctx.stroke();
      break;
    case "path": {
      const shapes = shapesOf(mark, t);
      if (shapes) {
        ctx.lineWidth = (mark.lineWidth ?? 1.5) + width;
        ctx.stroke(shapes.line);
      }
      break;
    }
    case "rule":
      drawMark(
        ctx,
        { ...mark, stroke: paint, lineWidth: width, dash: undefined, label: undefined },
        c,
      );
      break;
    case "custom": {
      if (mark.outline) {
        mark.outline(ctx, t);
      } else {
        const box = rectPixels({ ...mark.box, minWidth: 0 }, t);
        squircle(ctx, box.x - width, box.y - width, box.w + width * 2, box.h + width * 2, 4);
      }
      ctx.stroke();
      break;
    }
    case "indexed": {
      const box = id === undefined ? null : mark.boxOf(id);
      if (id === undefined || !box) {
        break;
      }
      if (mark.outline) {
        mark.outline(ctx, id, t);
      } else {
        const pixels = rectPixels({ ...box, minWidth: 0 }, t);
        squircle(
          ctx,
          pixels.x - width / 2,
          pixels.y - width / 2,
          pixels.w + width,
          pixels.h + width,
          2 + width / 2,
        );
      }
      ctx.stroke();
      break;
    }
    case "text":
      break;
  }
}
