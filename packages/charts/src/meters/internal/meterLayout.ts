import { NEAR_LIMIT } from "@graffiti/shared/limitLevel.ts";

import type { ChartMark } from "../../core/scene.ts";
import type { ChartPoint } from "../../internal/curve.ts";
import { meterShare, meterState } from "../meters.ts";
import type { LimitMeter, Meter, MeterDatum, PartsMeter } from "../meters.ts";

/** The track's height in data space, and the pace mark reaching past it on both sides. */
export const LIMIT_HEIGHT = 14;
const TRACK = { y: 3, h: 8 };

/**
 * A limit meter: the track, the fill colored by its state, a gap where it nears the limit, and a mark
 * at the pace reaching past the track, so being ahead of pace reads before nearly running out.
 */
export function limitLayout(meter: LimitMeter): Array<ChartMark<MeterDatum>> {
  const share = meterShare(meter);
  const state = meterState(share, meter.pace);
  const marks: Array<ChartMark<MeterDatum>> = [
    {
      kind: "rect",
      id: meter.id,
      datum: { id: meter.id, meter, part: null },
      x: 0,
      w: 1,
      ...TRACK,
      radius: TRACK.h / 2,
      fill: "empty",
      fades: false,
    },
  ];
  if (share > 0) {
    marks.push({ kind: "rect", x: 0, w: share, ...TRACK, radius: TRACK.h / 2, fill: state.paint });
  }
  marks.push({ kind: "rect", x: NEAR_LIMIT, w: 0, ...TRACK, minWidth: 1, fill: "panel" });
  if (meter.pace !== undefined) {
    marks.push({
      kind: "rect",
      x: meter.pace,
      w: 0,
      y: 0,
      h: LIMIT_HEIGHT,
      minWidth: 2,
      radius: 1,
      fill: "text",
    });
  }
  return marks;
}

/** A parts meter: each part as wide as its value, at least 3 pixels, then what's free. */
export function partsLayout(meter: PartsMeter): Array<ChartMark<MeterDatum>> {
  const marks: Array<ChartMark<MeterDatum>> = [];
  let at = 0;
  for (const part of meter.parts) {
    marks.push({
      kind: "rect",
      id: `${meter.id}:${part.id}`,
      datum: { id: `${meter.id}:${part.id}`, meter, part },
      x: at,
      w: part.value,
      y: 0,
      h: 1,
      minWidth: 3,
      inset: 0.5,
      radius: 3,
      fill: { color: part.color },
    });
    at += part.value;
  }
  if (at < meter.limit) {
    marks.push({
      kind: "rect",
      x: at,
      w: meter.limit - at,
      y: 0,
      h: 1,
      inset: 0.5,
      radius: 3,
      fill: "empty",
    });
  }
  return marks;
}

/** A ring's size in pixels, and its stroke. */
export const RING_SIZE = 44;
const RING_STROKE = 4;

/** A point on a ring of `radius` (in data space), `turn` of the way round clockwise from the top. */
function onRing(radius: number, turn: number): ChartPoint {
  const angle = turn * 2 * Math.PI;
  return [radius * Math.sin(angle), radius * Math.cos(angle)];
}

/**
 * A ring in a square from -1 to 1: the track all the way round, the used share from the top
 * clockwise, and a tick across it at the pace. The track closes on itself so pointing anywhere
 * inside reads the meter.
 */
export function ringLayout(meter: Meter, size = RING_SIZE): Array<ChartMark<MeterDatum>> {
  const unit = size / 2;
  const radius = (unit - RING_STROKE / 2) / unit;
  const share = meterShare(meter);
  const pace = meter.kind === "limit" ? meter.pace : undefined;
  const arc = (turns: number) => {
    const steps = Math.max(2, Math.ceil(64 * turns));
    return Array.from({ length: steps + 1 }, (_, index) => onRing(radius, (index / steps) * turns));
  };
  const marks: Array<ChartMark<MeterDatum>> = [
    {
      kind: "path",
      id: meter.id,
      datum: { id: meter.id, meter, part: null },
      points: arc(1),
      close: { along: [] },
      stroke: "empty",
      lineWidth: RING_STROKE,
      fades: false,
    },
  ];
  if (share > 0) {
    marks.push({
      kind: "path",
      points: arc(share),
      stroke: meterState(share, pace).paint,
      lineWidth: RING_STROKE,
    });
  }
  if (pace !== undefined) {
    const reach = 4 / unit;
    marks.push({
      kind: "path",
      points: [onRing(radius - reach, pace), onRing(radius + reach, pace)],
      stroke: "text",
      lineWidth: 2,
    });
  }
  return marks;
}
