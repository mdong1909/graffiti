import type { EmbeddedFont } from "@libpdf/core";
import { PdfArray, PdfNumber, PdfString, ops } from "@libpdf/core";
import { colord, extend } from "colord";
import namesPlugin from "colord/plugins/names";

import { unsupported } from "./errors";
import type { Face, ParsedFont, ShapedGlyph } from "./fonts";
import { getPrimaryFace, layoutText, parseFont } from "./fonts";
import type { PdfImage } from "./image";
import type { Matrix } from "./matrix";
import { IDENTITY, applyToPoint, invert, multiply } from "./matrix";

export type Operator = ReturnType<typeof ops.fill>;

export type Resources = {
  getGraphicsState: (fillAlpha: number, strokeAlpha: number) => string;
  getFont: (face: Face) => { font: EmbeddedFont; name: string };
  getImage: (image: PdfImage) => string;
};

export type Command = Operator | ((resources: Resources) => Array<Operator>);

extend([namesPlugin]);

type Rgb = { r: number; g: number; b: number; a: number };

type PdfState = {
  fill: string | null;
  stroke: string | null;
  lineWidth: number | null;
  lineCap: number | null;
  lineJoin: number | null;
  miterLimit: number | null;
  dash: string | null;
  fillAlpha: number;
  strokeAlpha: number;
};

type State = {
  matrix: Matrix;
  fillStyle: Rgb;
  strokeStyle: Rgb;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  miterLimit: number;
  lineDash: Array<number>;
  lineDashOffset: number;
  globalAlpha: number;
  font: string;
  textAlign: string;
  textBaseline: string;
  letterSpacing: number;
  pdf: PdfState;
};

type PathSegment =
  | { type: "M" | "L"; x: number; y: number }
  | { type: "C"; x1: number; y1: number; x2: number; y2: number; x: number; y: number }
  | { type: "Z" };

type Point = { x: number; y: number };

const LINE_CAPS: Record<CanvasLineCap, 0 | 1 | 2> = { butt: 0, round: 1, square: 2 };
const LINE_JOINS: Record<CanvasLineJoin, 0 | 1 | 2> = { miter: 0, round: 1, bevel: 2 };

const BLACK: Rgb = { r: 0, g: 0, b: 0, a: 1 };

const initialPdfState = (): PdfState => ({
  fill: null,
  stroke: null,
  lineWidth: null,
  lineCap: null,
  lineJoin: null,
  miterLimit: null,
  dash: null,
  fillAlpha: 1,
  strokeAlpha: 1,
});

const initialState = (): State => ({
  matrix: IDENTITY,
  fillStyle: BLACK,
  strokeStyle: BLACK,
  lineWidth: 1,
  lineCap: "butt",
  lineJoin: "miter",
  miterLimit: 10,
  lineDash: [],
  lineDashOffset: 0,
  globalAlpha: 1,
  font: "10px sans-serif",
  textAlign: "start",
  textBaseline: "alphabetic",
  letterSpacing: 0,
  pdf: initialPdfState(),
});

const parseColor = (value: string): Rgb | null => {
  if (value.trim().toLowerCase() === "transparent") {
    return { r: 0, g: 0, b: 0, a: 0 };
  }

  const color = colord(value);

  if (!color.isValid()) {
    return null;
  }

  const { r, g, b, a } = color.toRgb();

  return { r: r / 255, g: g / 255, b: b / 255, a };
};

const colorKey = (color: Rgb) => `${color.r} ${color.g} ${color.b}`;

type FontInternals = { usedGlyphs: Map<number, Set<string>> };

const isOwnGlyph = (font: EmbeddedFont, gid: number, text: string) => {
  const [codePoint, ...rest] = Array.from(text, (char) => char.codePointAt(0));

  return codePoint !== undefined && rest.length === 0 && font.codePointToGid(codePoint) === gid;
};

// Shaped glyphs (ligatures, contextual forms) have no single code point, so they can't go through
// `encodeText`. Subsetting and ToUnicode still need to know which glyphs are used, and for what text.
// `patches/@libpdf__core@0.5.4.patch` makes them read it from here.
const markGlyphUsed = (font: EmbeddedFont, { gid, text }: ShapedGlyph) => {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion, quality/no-chained-type-assertions -- @libpdf/core keeps its glyph usage in this field and has no public way to add a glyph by id.
  const { usedGlyphs } = font as unknown as FontInternals;
  const [marked] = usedGlyphs.get(gid) ?? [];

  // A PDF gives each glyph one text, so a glyph drawn for several keeps the character it was made for.
  if (!marked || isOwnGlyph(font, gid, text)) {
    usedGlyphs.set(gid, new Set([text]));
  }
};

export type PdfContext = ReturnType<typeof createContext>;

export const createContext = (options: {
  getCanvas: () => object;
  getSize: () => { width: number; height: number };
}) => {
  let commands: Array<Command> = [];
  let state = initialState();
  const stack: Array<State> = [];
  let segments: Array<PathSegment> = [];
  let current: Point | null = null;
  let subpathStart: Point | null = null;

  const emit = (command: Command) => {
    commands.push(command);
  };

  const toBase = (x: number, y: number): Point => {
    const [bx, by] = applyToPoint(state.matrix, x, y);

    return { x: bx, y: by };
  };

  const toUser = (point: Point): Point => {
    const inverse = invert(state.matrix);

    if (!inverse) {
      return point;
    }

    const [ux, uy] = applyToPoint(inverse, point.x, point.y);

    return { x: ux, y: uy };
  };

  const moveTo = (x: number, y: number) => {
    const point = toBase(x, y);

    segments.push({ type: "M", ...point });
    current = point;
    subpathStart = point;
  };

  const lineTo = (x: number, y: number) => {
    if (!current) {
      moveTo(x, y);
      return;
    }

    const point = toBase(x, y);

    segments.push({ type: "L", ...point });
    current = point;
  };

  const bezierCurveTo = (x1: number, y1: number, x2: number, y2: number, x: number, y: number) => {
    if (!current) {
      moveTo(x1, y1);
    }

    const c1 = toBase(x1, y1);
    const c2 = toBase(x2, y2);
    const end = toBase(x, y);

    segments.push({ type: "C", x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y, x: end.x, y: end.y });
    current = end;
  };

  const quadraticCurveTo = (cpx: number, cpy: number, x: number, y: number) => {
    if (!current) {
      moveTo(cpx, cpy);
    }

    const start = toUser(current ?? { x: cpx, y: cpy });

    bezierCurveTo(
      start.x + (2 / 3) * (cpx - start.x),
      start.y + (2 / 3) * (cpy - start.y),
      x + (2 / 3) * (cpx - x),
      y + (2 / 3) * (cpy - y),
      x,
      y,
    );
  };

  const closePath = () => {
    if (!current) {
      return;
    }

    segments.push({ type: "Z" });
    current = subpathStart;
  };

  const arc = (
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    counterclockwise = false,
  ) => {
    if (radius < 0) {
      throw new RangeError("The radius provided is negative");
    }

    let delta = endAngle - startAngle;
    const fullCircle = Math.PI * 2;

    if (!counterclockwise && delta >= fullCircle) {
      delta = fullCircle;
    } else if (counterclockwise && delta <= -fullCircle) {
      delta = -fullCircle;
    } else if (!counterclockwise) {
      delta = ((delta % fullCircle) + fullCircle) % fullCircle;
    } else {
      delta = -(((-delta % fullCircle) + fullCircle) % fullCircle);
    }

    const startX = x + radius * Math.cos(startAngle);
    const startY = y + radius * Math.sin(startAngle);

    if (current) {
      lineTo(startX, startY);
    } else {
      moveTo(startX, startY);
    }

    if (radius === 0 || delta === 0) {
      return;
    }

    const pieces = Math.max(1, Math.ceil(Math.abs(delta) / (Math.PI / 2) - 1e-9));
    const step = delta / pieces;
    const handle = (4 / 3) * Math.tan(step / 4);

    for (let index = 0; index < pieces; index += 1) {
      const from = startAngle + index * step;
      const to = from + step;
      const cosFrom = Math.cos(from);
      const sinFrom = Math.sin(from);
      const cosTo = Math.cos(to);
      const sinTo = Math.sin(to);

      bezierCurveTo(
        x + radius * (cosFrom - handle * sinFrom),
        y + radius * (sinFrom + handle * cosFrom),
        x + radius * (cosTo + handle * sinTo),
        y + radius * (sinTo - handle * cosTo),
        x + radius * cosTo,
        y + radius * sinTo,
      );
    }
  };

  const arcTo = (x1: number, y1: number, x2: number, y2: number, radius: number) => {
    if (radius < 0) {
      throw new RangeError("The radius provided is negative");
    }

    if (!current) {
      moveTo(x1, y1);
      return;
    }

    const p0 = toUser(current);
    const v0 = { x: p0.x - x1, y: p0.y - y1 };
    const v1 = { x: x2 - x1, y: y2 - y1 };
    const len0 = Math.hypot(v0.x, v0.y);
    const len1 = Math.hypot(v1.x, v1.y);
    const cross = v0.x * v1.y - v0.y * v1.x;

    if (len0 === 0 || len1 === 0 || radius === 0 || Math.abs(cross) < 1e-12) {
      lineTo(x1, y1);
      return;
    }

    const cosAngle = (v0.x * v1.x + v0.y * v1.y) / (len0 * len1);
    const halfAngle = Math.acos(Math.max(-1, Math.min(1, cosAngle))) / 2;
    const tangentLength = radius / Math.tan(halfAngle);
    const t0 = { x: x1 + (v0.x / len0) * tangentLength, y: y1 + (v0.y / len0) * tangentLength };
    const t1 = { x: x1 + (v1.x / len1) * tangentLength, y: y1 + (v1.y / len1) * tangentLength };
    const bisector = { x: v0.x / len0 + v1.x / len1, y: v0.y / len0 + v1.y / len1 };
    const bisectorLength = Math.hypot(bisector.x, bisector.y);
    const centerDistance = radius / Math.sin(halfAngle);
    const center = {
      x: x1 + (bisector.x / bisectorLength) * centerDistance,
      y: y1 + (bisector.y / bisectorLength) * centerDistance,
    };

    lineTo(t0.x, t0.y);
    arc(
      center.x,
      center.y,
      radius,
      Math.atan2(t0.y - center.y, t0.x - center.x),
      Math.atan2(t1.y - center.y, t1.x - center.x),
      cross > 0,
    );
  };

  const rect = (x: number, y: number, width: number, height: number) => {
    moveTo(x, y);
    lineTo(x + width, y);
    lineTo(x + width, y + height);
    lineTo(x, y + height);
    closePath();
    moveTo(x, y);
  };

  const buildPathOperators = (): Array<Operator> => {
    const inverse = invert(state.matrix);

    if (!inverse) {
      return [];
    }

    const toPdf = (x: number, y: number) => applyToPoint(inverse, x, y);
    const result: Array<Operator> = [];

    for (const segment of segments) {
      if (segment.type === "M") {
        const [x, y] = toPdf(segment.x, segment.y);

        result.push(ops.moveTo(x, y));
      } else if (segment.type === "L") {
        const [x, y] = toPdf(segment.x, segment.y);

        result.push(ops.lineTo(x, y));
      } else if (segment.type === "C") {
        const [x1, y1] = toPdf(segment.x1, segment.y1);
        const [x2, y2] = toPdf(segment.x2, segment.y2);
        const [x, y] = toPdf(segment.x, segment.y);

        result.push(ops.curveTo(x1, y1, x2, y2, x, y));
      } else {
        result.push(ops.closePath());
      }
    }

    return result;
  };

  const syncFill = (color: Rgb) => {
    const key = colorKey(color);

    if (state.pdf.fill !== key) {
      emit(ops.setNonStrokingRGB(color.r, color.g, color.b));
      state.pdf.fill = key;
    }
  };

  const syncStroke = (color: Rgb) => {
    const key = colorKey(color);

    if (state.pdf.stroke !== key) {
      emit(ops.setStrokingRGB(color.r, color.g, color.b));
      state.pdf.stroke = key;
    }
  };

  const syncAlpha = (fillAlpha: number, strokeAlpha: number) => {
    if (state.pdf.fillAlpha === fillAlpha && state.pdf.strokeAlpha === strokeAlpha) {
      return;
    }

    emit((resources) => [ops.setGraphicsState(resources.getGraphicsState(fillAlpha, strokeAlpha))]);
    state.pdf.fillAlpha = fillAlpha;
    state.pdf.strokeAlpha = strokeAlpha;
  };

  const syncStrokeStyle = () => {
    const pdf = state.pdf;

    if (pdf.lineWidth !== state.lineWidth) {
      emit(ops.setLineWidth(state.lineWidth));
      pdf.lineWidth = state.lineWidth;
    }

    if (pdf.lineCap !== LINE_CAPS[state.lineCap]) {
      emit(ops.setLineCap(LINE_CAPS[state.lineCap]));
      pdf.lineCap = LINE_CAPS[state.lineCap];
    }

    if (pdf.lineJoin !== LINE_JOINS[state.lineJoin]) {
      emit(ops.setLineJoin(LINE_JOINS[state.lineJoin]));
      pdf.lineJoin = LINE_JOINS[state.lineJoin];
    }

    if (pdf.miterLimit !== state.miterLimit) {
      emit(ops.setMiterLimit(state.miterLimit));
      pdf.miterLimit = state.miterLimit;
    }

    const dashKey = `${state.lineDash.join(",")}@${state.lineDashOffset}`;

    if (pdf.dash !== dashKey) {
      emit(
        ops.setDashPattern(
          new PdfArray(state.lineDash.map((value) => PdfNumber.of(value))),
          state.lineDashOffset,
        ),
      );
      pdf.dash = dashKey;
    }
  };

  const fill = (rule?: unknown) => {
    if (rule !== undefined && rule !== "nonzero" && rule !== "evenodd") {
      return unsupported("fill() with a Path2D");
    }

    const color = state.fillStyle;

    if (segments.length === 0 || color.a * state.globalAlpha === 0) {
      return;
    }

    syncFill(color);
    syncAlpha(color.a * state.globalAlpha, state.pdf.strokeAlpha);

    for (const operator of buildPathOperators()) {
      emit(operator);
    }

    emit(rule === "evenodd" ? ops.fillEvenOdd() : ops.fill());
  };

  const stroke = (path?: unknown) => {
    if (path !== undefined) {
      return unsupported("stroke() with a Path2D");
    }

    const color = state.strokeStyle;

    if (segments.length === 0 || color.a * state.globalAlpha === 0 || state.lineWidth === 0) {
      return;
    }

    syncStroke(color);
    syncAlpha(state.pdf.fillAlpha, color.a * state.globalAlpha);
    syncStrokeStyle();

    for (const operator of buildPathOperators()) {
      emit(operator);
    }

    emit(ops.stroke());
  };

  const clip = (rule?: unknown) => {
    if (rule !== undefined && rule !== "nonzero" && rule !== "evenodd") {
      return unsupported("clip() with a Path2D");
    }

    for (const operator of buildPathOperators()) {
      emit(operator);
    }

    emit(rule === "evenodd" ? ops.clipEvenOdd() : ops.clip());
    emit(ops.endPath());
  };

  const transform = (a: number, b: number, c: number, d: number, e: number, f: number) => {
    state.matrix = multiply(state.matrix, [a, b, c, d, e, f]);
    emit(ops.concatMatrix(a, b, c, d, e, f));
  };

  const setTransform = (a: number, b: number, c: number, d: number, e: number, f: number) => {
    const inverse = invert(state.matrix);

    if (!inverse) {
      return unsupported("setTransform() after a singular transform");
    }

    const [ra, rb, rc, rd, re, rf] = multiply(inverse, [a, b, c, d, e, f]);

    emit(ops.concatMatrix(ra, rb, rc, rd, re, rf));
    state.matrix = [a, b, c, d, e, f];
  };

  const baselineOffset = (parsed: ParsedFont) => {
    const face = getPrimaryFace(parsed);
    const ascent = face.ascent * parsed.size;
    const descent = face.descent * parsed.size;

    switch (state.textBaseline) {
      case "top":
        return ascent;
      case "hanging":
        return ascent * 0.8;
      case "middle":
        return (ascent - descent) / 2;
      case "bottom":
      case "ideographic":
        return -descent;
      default:
        return 0;
    }
  };

  const drawText = (text: string, x: number, y: number, mode: "fill" | "stroke") => {
    const parsed = parseFont(state.font);
    const { runs, width: glyphWidth } = layoutText(text, parsed);
    const glyphCount = runs.reduce((total, run) => total + run.glyphs.length, 0);
    const width = glyphWidth + state.letterSpacing * glyphCount;
    const color = mode === "fill" ? state.fillStyle : state.strokeStyle;

    if (runs.length === 0 || color.a * state.globalAlpha === 0) {
      return;
    }

    let startX = x;

    if (state.textAlign === "center") {
      startX = x - width / 2;
    } else if (state.textAlign === "right" || state.textAlign === "end") {
      startX = x - width;
    }

    const baselineY = y + baselineOffset(parsed);

    if (mode === "fill") {
      syncFill(color);
      syncAlpha(color.a * state.globalAlpha, state.pdf.strokeAlpha);
    } else {
      syncStroke(color);
      syncAlpha(state.pdf.fillAlpha, color.a * state.globalAlpha);
      syncStrokeStyle();
    }

    const letterSpacing = state.letterSpacing;
    const size = parsed.size;

    emit((resources) => {
      const result: Array<Operator> = [ops.beginText()];

      if (mode === "stroke") {
        result.push(ops.setTextRenderMode(1));
      }

      let cursor = startX;

      for (const run of runs) {
        const { font, name } = resources.getFont(run.face);

        result.push(ops.setFont(name, size));

        for (const glyph of run.glyphs) {
          markGlyphUsed(font, glyph);

          result.push(
            ops.setTextMatrix(
              1,
              0,
              0,
              -1,
              cursor + glyph.xOffset * size,
              baselineY - glyph.yOffset * size,
            ),
            ops.showText(PdfString.fromBytes(Uint8Array.of(glyph.gid >> 8, glyph.gid & 255))),
          );

          cursor += glyph.xAdvance * size + letterSpacing;
        }
      }

      if (mode === "stroke") {
        result.push(ops.setTextRenderMode(0));
      }

      result.push(ops.endText());

      return result;
    });
  };

  const drawImage = (image: unknown, ...args: Array<number>) => {
    if (!image || typeof image !== "object" || !("bytes" in image) || !("format" in image)) {
      return unsupported("drawImage() with anything other than a PdfImage");
    }

    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Checked above that this is a PdfImage.
    const pdfImage = image as PdfImage;
    let source: [number, number, number, number] = [0, 0, pdfImage.width, pdfImage.height];
    let destination: [number, number, number, number];

    if (args.length === 2) {
      destination = [args[0], args[1], pdfImage.width, pdfImage.height];
    } else if (args.length === 4) {
      destination = [args[0], args[1], args[2], args[3]];
    } else if (args.length === 8) {
      source = [args[0], args[1], args[2], args[3]];
      destination = [args[4], args[5], args[6], args[7]];
    } else {
      return unsupported("drawImage() with this many arguments");
    }

    const [sx, sy, sw, sh] = source;
    const [dx, dy, dw, dh] = destination;

    if (sw === 0 || sh === 0 || dw === 0 || dh === 0 || state.globalAlpha === 0) {
      return;
    }

    const scaleX = dw / sw;
    const scaleY = dh / sh;
    const fullWidth = pdfImage.width * scaleX;
    const fullHeight = pdfImage.height * scaleY;
    const originX = dx - sx * scaleX;
    const originY = dy - sy * scaleY;
    const isCropped =
      source[0] !== 0 || source[1] !== 0 || sw !== pdfImage.width || sh !== pdfImage.height;

    const savedPdfState = { ...state.pdf };

    emit(ops.pushGraphicsState());

    if (isCropped) {
      emit(ops.rectangle(dx, dy, dw, dh));
      emit(ops.clip());
      emit(ops.endPath());
    }

    syncAlpha(state.globalAlpha, state.globalAlpha);
    emit(ops.concatMatrix(fullWidth, 0, 0, -fullHeight, originX, originY + fullHeight));
    emit((resources) => [ops.paintXObject(resources.getImage(pdfImage))]);
    emit(ops.popGraphicsState());
    state.pdf = savedPdfState;
  };

  const clearRect = (x: number, y: number, width: number, height: number) => {
    const { width: canvasWidth, height: canvasHeight } = options.getSize();
    const coversCanvas = x <= 0 && y <= 0 && x + width >= canvasWidth && y + height >= canvasHeight;

    if (!coversCanvas || stack.length > 0) {
      return unsupported("clearRect() other than a full clear at the top level");
    }

    // Konva clears the whole layer before every redraw, including the ones it batches onto a timer
    // after the scene was already drawn, so a full clear forgets what was recorded.
    commands = [];
    state.pdf = initialPdfState();

    if (state.matrix.some((value, index) => value !== IDENTITY[index])) {
      emit(ops.concatMatrix(...state.matrix));
    }
  };

  const reset = () => {
    commands = [];
    state = initialState();
    stack.length = 0;
    segments = [];
    current = null;
    subpathStart = null;
  };

  const save = () => {
    stack.push({ ...state, lineDash: [...state.lineDash], pdf: { ...state.pdf } });
    emit(ops.pushGraphicsState());
  };

  const restore = () => {
    const previous = stack.pop();

    if (!previous) {
      return;
    }

    state = previous;
    emit(ops.popGraphicsState());
  };

  const measureText = (text: string) => {
    const parsed = parseFont(state.font);
    const { runs, width: glyphWidth } = layoutText(text, parsed);
    const face = getPrimaryFace(parsed);
    const glyphCount = runs.reduce((total, run) => total + run.glyphs.length, 0);
    const width = glyphWidth + state.letterSpacing * glyphCount;

    return {
      width,
      actualBoundingBoxLeft: 0,
      actualBoundingBoxRight: width,
      actualBoundingBoxAscent: face.ascent * parsed.size,
      actualBoundingBoxDescent: face.descent * parsed.size,
      // Browsers round the font box to whole pixels, and Konva positions text from it.
      fontBoundingBoxAscent: Math.round(face.ascent * parsed.size),
      fontBoundingBoxDescent: Math.round(face.descent * parsed.size),
    };
  };

  const setColor = (key: "fillStyle" | "strokeStyle", value: unknown) => {
    if (typeof value !== "string") {
      return unsupported("gradients and patterns");
    }

    const color = parseColor(value);

    if (color) {
      state[key] = color;
    }
  };

  const context = {
    get canvas() {
      return options.getCanvas();
    },
    get fillStyle(): string {
      return colord({
        r: state.fillStyle.r * 255,
        g: state.fillStyle.g * 255,
        b: state.fillStyle.b * 255,
        a: state.fillStyle.a,
      }).toRgbString();
    },
    set fillStyle(value: unknown) {
      setColor("fillStyle", value);
    },
    get strokeStyle(): string {
      return colord({
        r: state.strokeStyle.r * 255,
        g: state.strokeStyle.g * 255,
        b: state.strokeStyle.b * 255,
        a: state.strokeStyle.a,
      }).toRgbString();
    },
    set strokeStyle(value: unknown) {
      setColor("strokeStyle", value);
    },
    get lineWidth() {
      return state.lineWidth;
    },
    set lineWidth(value: number) {
      if (Number.isFinite(value) && value > 0) {
        state.lineWidth = value;
      }
    },
    get lineCap() {
      return state.lineCap;
    },
    set lineCap(value: CanvasLineCap) {
      if (value in LINE_CAPS) {
        state.lineCap = value;
      }
    },
    get lineJoin() {
      return state.lineJoin;
    },
    set lineJoin(value: CanvasLineJoin) {
      if (value in LINE_JOINS) {
        state.lineJoin = value;
      }
    },
    get miterLimit() {
      return state.miterLimit;
    },
    set miterLimit(value: number) {
      if (Number.isFinite(value) && value > 0) {
        state.miterLimit = value;
      }
    },
    get lineDashOffset() {
      return state.lineDashOffset;
    },
    set lineDashOffset(value: number) {
      state.lineDashOffset = value;
    },
    get globalAlpha() {
      return state.globalAlpha;
    },
    set globalAlpha(value: number) {
      if (value >= 0 && value <= 1) {
        state.globalAlpha = value;
      }
    },
    get globalCompositeOperation() {
      return "source-over";
    },
    set globalCompositeOperation(value: string) {
      if (value !== "source-over") {
        unsupported(`globalCompositeOperation ${value}`);
      }
    },
    get font() {
      return state.font;
    },
    set font(value: string) {
      parseFont(value);
      state.font = value;
    },
    get textAlign() {
      return state.textAlign;
    },
    set textAlign(value: string) {
      state.textAlign = value;
    },
    get textBaseline() {
      return state.textBaseline;
    },
    set textBaseline(value: string) {
      state.textBaseline = value;
    },
    get letterSpacing() {
      return `${state.letterSpacing}px`;
    },
    set letterSpacing(value: string) {
      state.letterSpacing = Number.parseFloat(value) || 0;
    },
    direction: "ltr",
    imageSmoothingEnabled: true,
    imageSmoothingQuality: "low",
    save,
    restore,
    reset,
    setTransform,
    transform,
    translate: (x: number, y: number) => transform(1, 0, 0, 1, x, y),
    scale: (x: number, y: number) => transform(x, 0, 0, y, 0, 0),
    rotate: (angle: number) => {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      transform(cos, sin, -sin, cos, 0, 0);
    },
    beginPath: () => {
      segments = [];
      current = null;
      subpathStart = null;
    },
    moveTo,
    lineTo,
    bezierCurveTo,
    quadraticCurveTo,
    arc,
    arcTo,
    rect,
    closePath,
    fill,
    stroke,
    clip,
    setLineDash: (dash: Array<number>) => {
      const hasInvalid = dash.some((value) => !Number.isFinite(value) || value < 0);

      if (hasInvalid) {
        return;
      }

      state.lineDash = dash.length % 2 === 0 ? [...dash] : [...dash, ...dash];
    },
    getLineDash: () => [...state.lineDash],
    fillText: (text: string, x: number, y: number, maxWidth?: number) => {
      if (maxWidth !== undefined && measureText(text).width > maxWidth) {
        return unsupported("fillText() squeezed to maxWidth");
      }

      drawText(text, x, y, "fill");
    },
    strokeText: (text: string, x: number, y: number) => {
      drawText(text, x, y, "stroke");
    },
    measureText,
    drawImage,
    clearRect,
    fillRect: (x: number, y: number, width: number, height: number) => {
      const savedSegments = segments;
      const savedCurrent = current;
      const savedStart = subpathStart;

      segments = [];
      rect(x, y, width, height);
      fill();
      segments = savedSegments;
      current = savedCurrent;
      subpathStart = savedStart;
    },
    isPointInPath: () => false,
    isPointInStroke: () => false,
    ellipse: () => unsupported("ellipse()"),
    roundRect: () => unsupported("roundRect()"),
    createLinearGradient: () => unsupported("gradients"),
    createRadialGradient: () => unsupported("gradients"),
    createPattern: () => unsupported("patterns"),
    getImageData: () => unsupported("getImageData()"),
    putImageData: () => unsupported("putImageData()"),
    createImageData: () => unsupported("createImageData()"),
    getCommands: (): Array<Command> => commands,
  };

  return context;
};
