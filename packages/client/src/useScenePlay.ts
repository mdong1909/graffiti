import { useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

/**
 * The clock for a scripted scene, such as a landing page's moment that plays once and holds on its
 * end, so no scene depends on scrolling. The scene renders finished on the server, in print, in a
 * full-page capture and with reduced motion. It plays from the start only when it's on screen as
 * the page loads, or when it comes within half a screen of the viewport from below, so the reset
 * happens out of sight.
 *
 * `at` turns elapsed milliseconds into the scene's step, and must be a module-level function so
 * the scene re-renders only when the step changes. Put the returned ref on the scene's root.
 *
 * ```tsx
 * const [ref, step] = useScenePlay(PLAY_MS, stepAt);
 * return <Box ref={ref}>{step >= 2 ? <Answered /> : <Asking />}</Box>;
 * ```
 */
export function useScenePlay(
  totalMs: number,
  at: (ms: number) => number,
): [RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(() => at(totalMs));
  useLayoutEffect(() => {
    const element = ref.current;
    if (element === null || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    let frame = 0;
    const play = () => {
      const start = performance.now();
      const tick = (now: number) => {
        const elapsed = Math.min(totalMs, now - start);
        setStep(at(elapsed));
        if (elapsed < totalMs) {
          frame = requestAnimationFrame(tick);
        }
      };
      setStep(at(0));
      frame = requestAnimationFrame(tick);
    };
    const finish = () => {
      cancelAnimationFrame(frame);
      setStep(at(totalMs));
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry === undefined || !entry.isIntersecting) {
          return;
        }
        observer.disconnect();
        // Already in view after the first check (a resize or a jump): stay finished.
        if (entry.boundingClientRect.top >= window.innerHeight) {
          play();
        }
      },
      { rootMargin: "0px 0px 50% 0px" },
    );
    if (element.getBoundingClientRect().top < window.innerHeight) {
      play();
    } else {
      observer.observe(element);
    }
    window.addEventListener("beforeprint", finish);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("beforeprint", finish);
    };
  }, [totalMs, at]);
  return [ref, step];
}
