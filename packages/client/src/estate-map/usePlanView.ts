import {
  getDirection,
  getFrameMiddle,
  getTurn,
  getWholeView,
  ignoreSmallTurn,
  isInFrame,
  isWholeView,
  moveView,
  showSpot,
  toFrame,
} from "@graffiti/shared/estate-map/plan-view.ts";
import type { PlanFrame, PlanView } from "@graffiti/shared/estate-map/plan-view.ts";
import type { Point } from "@graffiti/shared/estate-map/shapes.ts";
import { pinchOf, wheelFactor } from "@graffiti/shared/zoom.ts";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, PointerEvent } from "react";

/**
 * Moves an estate's plan: drag it, zoom with a pinch or Ctrl or ⌘ and the wheel, and turn it with two fingers or Shift
 * and a drag. The rest are the buttons' and keys' moves. Spread `handlers` on the plan's svg, whose viewBox is `frame`.
 */
export const usePlanView = (frame: PlanFrame) => {
  const svg = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<PlanView>(() => getWholeView(frame));
  const [pixelsPerUnit, setPixelsPerUnit] = useState(1);
  const [isDragging, setIsDragging] = useState(false);

  const pointers = useRef(new Map<number, Pointer>());
  // The turn of the two fingers so far, with what's ignored of it.
  const turned = useRef(0);
  const wasDragged = useRef(false);

  const isWhole = isWholeView(view, frame);
  const { left, top, width, height } = frame;

  useLayoutEffect(() => {
    const node = svg.current;

    if (!node) {
      return;
    }

    const measure = () => {
      const { width: shown } = node.getBoundingClientRect();

      if (shown > 0) {
        setPixelsPerUnit(shown / width);
      }
    };

    measure();

    const observer = new ResizeObserver(measure);

    observer.observe(node);

    return () => observer.disconnect();
  }, [width]);

  // React's own listeners for these are passive, so they can't stop the page from scrolling or zooming.
  useEffect(() => {
    const node = svg.current;

    if (!node) {
      return;
    }

    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }

      event.preventDefault();

      const at = toFramePoint(node, event);
      const zoom = wheelFactor(event.deltaY, event.deltaMode);

      setView((current) =>
        moveView(current, { left, top, width, height }, { from: at, to: at, zoom }),
      );
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length > 1) {
        event.preventDefault();
      }
    };

    node.addEventListener("wheel", onWheel, { passive: false });
    node.addEventListener("touchstart", onTouchStart, { passive: false });

    return () => {
      node.removeEventListener("wheel", onWheel);
      node.removeEventListener("touchstart", onTouchStart);
    };
  }, [left, top, width, height]);

  const moveFromMiddle = (move: { zoom?: number; degrees?: number; by?: Point }) => {
    const middle = getFrameMiddle(frame);
    const [across, down] = move.by ?? [0, 0];

    setView((current) =>
      moveView(current, frame, {
        ...move,
        from: middle,
        to: [middle[0] + across, middle[1] + down],
      }),
    );
  };

  const zoomIn = () => moveFromMiddle({ zoom: ZOOM_STEP });
  const zoomOut = () => moveFromMiddle({ zoom: 1 / ZOOM_STEP });
  const turnLeft = () => moveFromMiddle({ degrees: -TURN_STEP });
  const turnRight = () => moveFromMiddle({ degrees: TURN_STEP });
  const showWhole = () => setView(getWholeView(frame));

  /** Brings a spot to the middle, unless it's already in the frame. */
  const reveal = (at: Point) =>
    setView((current) =>
      isInFrame(toFrame(current, frame, at), frame) ? current : showSpot(current, frame, at),
    );

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) {
      return;
    }

    if (pointers.current.size === 0) {
      wasDragged.current = false;
    }

    turned.current = 0;

    pointers.current.set(event.pointerId, {
      start: [event.clientX, event.clientY],
      at: toFramePoint(event.currentTarget, event),
    });
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const node = event.currentTarget;
    const pointer = pointers.current.get(event.pointerId);

    if (!pointer || pointers.current.size > 2) {
      return;
    }

    // A press that left before it was a drag was let go outside, where nothing here hears of it.
    if (event.buttons === 0) {
      onPointerEnd(event);

      return;
    }

    const [startX, startY] = pointer.start;
    const isPinch = pointers.current.size === 2;

    // One finger scrolls the page past the whole map. Once it's enlarged or turned, it drags the map.
    if (!isPinch && event.pointerType === "touch" && isWhole) {
      return;
    }

    if (!wasDragged.current) {
      if (Math.hypot(event.clientX - startX, event.clientY - startY) < DRAG_DISTANCE) {
        return;
      }

      wasDragged.current = true;
      setIsDragging(true);
    }

    // Not before it's a drag: what holds the pointer gets the click too, instead of the stack that was pressed.
    if (!node.hasPointerCapture(event.pointerId)) {
      node.setPointerCapture(event.pointerId);
    }

    const before = [...pointers.current.values()].map(({ at }) => at);
    const to = toFramePoint(node, event);

    pointers.current.set(event.pointerId, { ...pointer, at: to });

    const after = [...pointers.current.values()].map(({ at }) => at);
    const [firstBefore, secondBefore] = before;
    const [first, second] = after;

    if (firstBefore && secondBefore && first && second) {
      const was = pinchOf(toXY(firstBefore), toXY(secondBefore));
      const is = pinchOf(toXY(first), toXY(second));
      const turnedBefore = turned.current;

      turned.current += getTurn(
        getDirection(firstBefore, secondBefore),
        getDirection(first, second),
      );

      const degrees = ignoreSmallTurn(turned.current) - ignoreSmallTurn(turnedBefore);

      setView((current) =>
        moveView(current, frame, {
          from: [was.center.x, was.center.y],
          to: [is.center.x, is.center.y],
          zoom: was.distance > 0 ? is.distance / was.distance : 1,
          degrees,
        }),
      );

      return;
    }

    if (event.shiftKey) {
      const middle = getFrameMiddle(frame);

      moveFromMiddle({
        degrees: getTurn(getDirection(middle, pointer.at), getDirection(middle, to)),
      });

      return;
    }

    setView((current) => moveView(current, frame, { from: pointer.at, to }));
  };

  const onPointerEnd = (event: PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(event.pointerId);
    turned.current = 0;

    if (pointers.current.size === 0) {
      setIsDragging(false);
    }
  };

  const onDoubleClick = (event: MouseEvent<SVGSVGElement>) => {
    const at = toFramePoint(event.currentTarget, event);

    setView((current) => moveView(current, frame, { from: at, to: at, zoom: ZOOM_STEP }));
  };

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }

    const step = width / 10;

    const moves: Record<string, () => void> = {
      "+": zoomIn,
      "=": zoomIn,
      "-": zoomOut,
      "[": turnLeft,
      "]": turnRight,
      "0": showWhole,
      ArrowLeft: () => moveFromMiddle({ by: [step, 0] }),
      ArrowRight: () => moveFromMiddle({ by: [-step, 0] }),
      ArrowUp: () => moveFromMiddle({ by: [0, step] }),
      ArrowDown: () => moveFromMiddle({ by: [0, -step] }),
    };

    const move = moves[event.key];

    if (move) {
      event.preventDefault();
      move();
    }
  };

  return {
    svg,
    view,
    isWhole,
    isDragging,
    /** How many pixels one unit of the map takes, to draw something at a size of its own. */
    pixelsPerUnit: pixelsPerUnit * view.scale,
    /** Whether the click that's being handled only ended a drag. */
    endedDrag: () => wasDragged.current,
    reveal,
    zoomIn,
    zoomOut,
    turnLeft,
    turnRight,
    showWhole,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onDoubleClick,
      onKeyDown,
    },
  };
};

type Pointer = {
  /** On the screen, to tell a drag from a press. */
  start: Point;
  /** In the frame. */
  at: Point;
};

/** Where the pointer is in an svg, in its viewBox's units. */
export const toFramePoint = (
  node: SVGSVGElement,
  { clientX, clientY }: { clientX: number; clientY: number },
): Point => {
  const toScreen = node.getScreenCTM();

  if (!toScreen) {
    return [0, 0];
  }

  const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(toScreen.inverse());

  return [x, y];
};

const toXY = ([x, y]: Point) => ({ x, y });

const ZOOM_STEP = 1.5;
const TURN_STEP = 45;

/** In pixels. A press that moves less is still a press. */
const DRAG_DISTANCE = 5;
