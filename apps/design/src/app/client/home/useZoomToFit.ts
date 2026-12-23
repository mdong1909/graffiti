import { useLayoutEffect, useRef, useState } from "react";

/**
 * Zooms a drawing made at `natural` pixels wide to fit its frame's width, following the frame as
 * it resizes. Put `frame` on the frame and `zoom` on the drawing's `style`.
 */
export function useZoomToFit(natural: number) {
  const frame = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.25);
  useLayoutEffect(() => {
    const element = frame.current;
    if (!element) {
      return;
    }
    const measure = () => setZoom(element.clientWidth / natural);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [natural]);
  return { frame, zoom };
}
