import { useEffect, useEffectEvent } from "react";
import type { RefObject } from "react";

/** A downward touch starting at the top of a page. Give other directions to the browser. */
export const useTouchPull = (
  heading: RefObject<HTMLElement | null>,
  enabled: boolean,
  onPull: (distance: number) => void,
  onRelease: (cancelled: boolean) => void,
) => {
  const pull = useEffectEvent(onPull);
  const release = useEffectEvent(onRelease);

  useEffect(() => {
    const surface = heading.current?.parentElement;
    if (!surface || !enabled) {
      return;
    }

    let origin: Touch | undefined;
    let dragging = false;
    const finish = (cancelled: boolean) => {
      surface.removeEventListener("touchmove", move);
      origin = undefined;
      if (dragging) {
        dragging = false;
        release(cancelled);
      }
    };
    const start = (event: TouchEvent) => {
      finish(true);
      if (window.scrollY > 0 || event.touches.length !== 1 || event.defaultPrevented) {
        return;
      }
      for (
        let node = event.target;
        node instanceof Element && node !== surface;
        node = node.parentElement
      ) {
        if (node.matches("input,textarea,select,[contenteditable=true]") || node.scrollTop > 0) {
          return;
        }
      }
      origin = event.touches[0];
      surface.addEventListener("touchmove", move, { passive: false });
    };
    const move = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!origin || !touch) {
        return;
      }
      if (
        !event.cancelable ||
        event.defaultPrevented ||
        event.touches.length !== 1 ||
        window.scrollY > 0
      ) {
        finish(true);
        return;
      }
      const dy = touch.clientY - origin.clientY;
      if (!dragging && dy <= Math.abs(touch.clientX - origin.clientX)) {
        finish(true);
        return;
      }
      event.preventDefault();
      dragging = true;
      pull(Math.max(0, dy));
    };
    const end = () => finish(false);
    const cancel = () => finish(true);
    surface.addEventListener("touchstart", start, { passive: true });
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
