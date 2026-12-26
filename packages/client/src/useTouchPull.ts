import { useEffect, useEffectEvent } from "react";
import type { RefObject } from "react";

import { scrollParent } from "./scrollParent.ts";

const DRAG_DISTANCE = 5;

/** Let the browser scroll to the top, then follow the rest of the downward pull. */
export const useTouchPull = (
  heading: RefObject<HTMLElement | null>,
  enabled: boolean,
  onPull: (distance: number, available: number) => void,
  onRelease: (cancelled: boolean) => void,
) => {
  const pull = useEffectEvent(onPull);
  const release = useEffectEvent(onRelease);

  useEffect(() => {
    const element = heading.current;
    if (!element || !enabled) {
      return;
    }
    const surface = element.closest<HTMLElement>("[data-pull-surface]") ?? element.parentElement;
    if (!surface) {
      return;
    }

    let origin: { x: number; y: number; available: number } | undefined;
    let scroller: HTMLElement;
    let atTop = false;
    let dragging = false;
    const finish = (cancelled: boolean) => {
      origin = undefined;
      if (dragging) {
        dragging = false;
        release(cancelled);
      }
    };
    const startPoint = (touch: Touch) => ({
      x: touch.clientX,
      y: touch.clientY,
      available: window.innerHeight - touch.clientY,
    });
    const start = (event: TouchEvent) => {
      finish(true);
      const touch = event.touches[0];
      if (!touch || event.touches.length !== 1 || event.defaultPrevented) {
        return;
      }
      scroller = scrollParent(element);
      for (
        let node = event.target;
        node instanceof Element && node !== scroller;
        node = node.parentElement
      ) {
        if (
          node.matches("input,textarea,select,[contenteditable=true],[role=dialog],[role=menu]") ||
          node.scrollTop > 0
        ) {
          return;
        }
      }
      atTop = scroller.scrollTop <= DRAG_DISTANCE;
      origin = startPoint(touch);
    };
    const move = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!origin || !touch) {
        return;
      }
      if (event.defaultPrevented || event.touches.length !== 1) {
        finish(true);
        return;
      }

      const dx = touch.clientX - origin.x;
      const dy = touch.clientY - origin.y;
      if (!dragging) {
        if (Math.hypot(dx, dy) < DRAG_DISTANCE) {
          return;
        }
        if (dy <= Math.abs(dx)) {
          finish(true);
          return;
        }
      }
      if (atTop && !dragging && scroller.scrollTop > 0 && scroller.scrollTop <= DRAG_DISTANCE) {
        scroller.scrollTop = 0;
      }
      if (scroller.scrollTop > 0) {
        if (dragging) {
          finish(true);
        }
        return;
      }
      if (!atTop) {
        atTop = true;
        origin = startPoint(touch);
        return;
      }
      // After native scrolling starts, moves can still drive the tree even when they can't cancel scrolling.
      if (event.cancelable) {
        event.preventDefault();
      }
      dragging = true;
      pull(Math.max(0, dy), origin.available);
    };
    const end = () => finish(false);
    const cancel = () => finish(true);
    surface.addEventListener("touchstart", start, { passive: true });
    // Install before the first touch so the browser knows this surface can claim a pull.
    surface.addEventListener("touchmove", move, { passive: false });
    surface.addEventListener("touchend", end);
    surface.addEventListener("touchcancel", cancel);
    return () => {
      surface.removeEventListener("touchstart", start);
      surface.removeEventListener("touchmove", move);
      surface.removeEventListener("touchend", end);
      surface.removeEventListener("touchcancel", cancel);
    };
  }, [heading, enabled]);
};
