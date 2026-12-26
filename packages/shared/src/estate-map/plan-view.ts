import { turnPoint } from "./shapes.ts";
import type { getBounds, Point } from "./shapes.ts";

/** How the plan is looked at: the spot in the middle of the frame, how much it's enlarged and how far it's turned. */
export type PlanView = {
  middle: Point;
  scale: number;
  /** Clockwise. */
  degrees: number;
};

/** The part of the map that shows before it's moved. What's drawn is measured in it too. */
export type PlanFrame = ReturnType<typeof getBounds>;

type PlanMove = {
  /** The spot in the frame that's held. */
  from: Point;
  /** Where it goes. */
  to: Point;
  /** How many times larger. */
  zoom?: number;
  degrees?: number;
};

export const getFrameMiddle = ({ left, top, width, height }: PlanFrame): Point => [
  left + width / 2,
  top + height / 2,
];

/** The whole map, the way it was drawn. */
export const getWholeView = (frame: PlanFrame): PlanView => ({
  middle: getFrameMiddle(frame),
  scale: 1,
  degrees: 0,
});

export const isWholeView = ({ middle, scale, degrees }: PlanView, frame: PlanFrame) => {
  const [x, y] = getFrameMiddle(frame);

  return scale === 1 && degrees === 0 && middle[0] === x && middle[1] === y;
};

/** Where a spot on the map is in the frame. */
export const toFrame = (
  { middle, scale, degrees }: PlanView,
  frame: PlanFrame,
  at: Point,
): Point => {
  const [x, y] = turnPoint(at, degrees, middle);
  const [middleX, middleY] = getFrameMiddle(frame);

  return [middleX + (x - middle[0]) * scale, middleY + (y - middle[1]) * scale];
};

/** What a spot in the frame is on the map. */
export const fromFrame = (
  { middle, scale, degrees }: PlanView,
  frame: PlanFrame,
  [x, y]: Point,
): Point => {
  const [middleX, middleY] = getFrameMiddle(frame);

  return turnPoint(
    [middle[0] + (x - middleX) / scale, middle[1] + (y - middleY) / scale],
    -degrees,
    middle,
  );
};

/** Drags, enlarges and turns the view at once. The middle stays on the map, so it can't be lost. */
export const moveView = (
  view: PlanView,
  frame: PlanFrame,
  { from, to, zoom = 1, degrees = 0 }: PlanMove,
): PlanView => {
  const held = fromFrame(view, frame, from);
  const scale = clamp(view.scale * zoom, MIN_SCALE, MAX_SCALE);
  const turned = simplifyDegrees(view.degrees + degrees);
  const [x, y] = fromFrame({ middle: held, scale, degrees: turned }, frame, to);

  // Holding the spot in the middle of the frame would put it at (x, y) from there, so the middle is as far the other way.
  return showSpot({ middle: held, scale, degrees: turned }, frame, [
    2 * held[0] - x,
    2 * held[1] - y,
  ]);
};

/** The same view with a spot in the middle. */
export const showSpot = (view: PlanView, frame: PlanFrame, [x, y]: Point): PlanView => ({
  ...view,
  middle: [
    clamp(x, frame.left, frame.left + frame.width),
    clamp(y, frame.top, frame.top + frame.height),
  ],
});

export const isInFrame = ([x, y]: Point, { left, top, width, height }: PlanFrame) =>
  x >= left && x <= left + width && y >= top && y <= top + height;

/** How far it is from one direction to another, the short way around. */
export const getTurn = (from: number, to: number) => simplifyDegrees(to - from);

/** The direction from one spot to another. */
export const getDirection = ([x, y]: Point, [toX, toY]: Point) =>
  (Math.atan2(toY - y, toX - x) * 180) / Math.PI;

/** Two fingers never spread without turning a little, so a pinch turns the map only past this. */
export const ignoreSmallTurn = (degrees: number) =>
  Math.sign(degrees) * Math.max(0, Math.abs(degrees) - SMALL_TURN);

/** Between -180 and 180. */
const simplifyDegrees = (degrees: number) => {
  const rest = ((degrees % 360) + 360) % 360;

  return rest > 180 ? rest - 360 : rest;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const MIN_SCALE = 0.6;
export const MAX_SCALE = 8;

const SMALL_TURN = 12;
