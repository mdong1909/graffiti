import { useEffect, useRef } from "react";

/** Long enough that a pointer passing over many things on its way loads none of them. */
const REST_MS = 100;

/** Handlers for something that opens on a click, to start loading it once a mouse rests on it or presses it. */
export const usePointerRest = (onRest: (() => void) | undefined) => {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stop = () => clearTimeout(timer.current);

  useEffect(() => () => clearTimeout(timer.current), []);

  return {
    onPointerEnter: ({ pointerType }: { pointerType: string }) => {
      // A finger only enters as it presses, and may be scrolling.
      if (onRest && pointerType === "mouse") {
        stop();
        timer.current = setTimeout(onRest, REST_MS);
      }
    },
    onPointerLeave: stop,
    onPointerDown: ({ pointerType }: { pointerType: string }) => {
      if (pointerType === "mouse") {
        // Else it is told again once the pointer has rested, after what it loaded was already used.
        stop();
        onRest?.();
      }
    },
  };
};
