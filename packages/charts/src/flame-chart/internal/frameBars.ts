import { paintKey } from "../../core/paint.ts";
import type { ChartRect } from "../../core/scene.ts";
import type { FramePaint } from "../profile.ts";

/** A frame's bar in pixels, and the gap above and below it. */
export const FRAME_BAR = 16;
export const FRAME_GAP = 1;
/** A frame's row: its bar and a gap on each side. */
export const FRAME_ROW = FRAME_BAR + FRAME_GAP * 2;

/** One frame of a flame chart or graph: where it runs, the top of its bar, and how it looks. */
export interface FrameBar<D> {
  readonly id: string;
  readonly datum: D;
  readonly from: number;
  readonly to: number;
  readonly y: number;
  readonly name: string;
  readonly paint: FramePaint;
  readonly opacity: number;
}

/**
 * The marks for `frames`, given row by row and left to right. Those wide enough draw with their
 * name, cut to fit as they zoom; those under `mergeBelow` that sit side by side with the same
 * paint merge into one bar, which points at the widest frame in it.
 */
export function frameBars<D>(
  frames: Iterable<FrameBar<D>>,
  mergeBelow: number,
): Array<ChartRect<D>> {
  const marks: Array<ChartRect<D>> = [];
  let run: { from: number; to: number; widest: FrameBar<D>; key: string } | null = null;
  const flush = () => {
    if (run) {
      const { id, datum, y, paint, opacity } = run.widest;
      marks.push({
        kind: "rect",
        id,
        datum,
        x: run.from,
        y,
        w: run.to - run.from,
        h: FRAME_BAR,
        fill: paint.fill,
        hatch: paint.hatch,
        opacity,
      });
      run = null;
    }
  };
  for (const frame of frames) {
    const { id, datum, from, to, y, name, paint, opacity } = frame;
    if (to - from < mergeBelow) {
      const key = `${y}|${paintKey(paint.fill)}|${paint.hatch === true}|${opacity}`;
      if (run && run.key === key && from - run.to < mergeBelow) {
        run.to = to;
        if (to - from > run.widest.to - run.widest.from) {
          run.widest = frame;
        }
      } else {
        flush();
        run = { from, to, widest: frame, key };
      }
      continue;
    }
    flush();
    marks.push({
      kind: "rect",
      id,
      datum,
      x: from,
      // The inset takes half a gap off every side, so the bar keeps its height and neighbors part.
      y: y - FRAME_GAP / 2,
      w: to - from,
      h: FRAME_BAR + FRAME_GAP,
      radius: 3,
      inset: FRAME_GAP / 2,
      fill: paint.fill,
      hatch: paint.hatch,
      opacity,
      label: { text: name, font: "mono", ink: paint.ink },
    });
  }
  flush();
  return marks;
}
