import { prefersReducedMotion } from "@graffiti/ui/theme/reducedMotion";
import { useRef } from "react";
import type { ComponentType } from "react";

import classes from "./SpeedyCloud.module.css";

/** Squat back, rev, then lean forward and launch: transforms anchored at the cloud's bottom. */
const WIND_UP: Array<Keyframe> = [
  { transform: "none", offset: 0 },
  { transform: "translateX(-2px) skewX(14deg) scale(1.28, 0.68)", offset: 0.45 },
  { transform: "translateX(-3px) skewX(16deg) scale(1.3, 0.66)", offset: 0.6 },
  { transform: "translateX(-1px) skewX(14deg) scale(1.27, 0.69)", offset: 0.7 },
  { transform: "translateX(-3px) skewX(16deg) scale(1.3, 0.66)", offset: 0.8 },
  { transform: "translateX(-1px) skewX(14deg) scale(1.27, 0.69)", offset: 0.9 },
  { transform: "translateX(-2px) skewX(15deg) scale(1.29, 0.67)", offset: 1 },
];

/** Puffs of exhaust left behind at the start line: [x, y, size] in pixels from the cloud's back bottom. */
const PUFFS: Array<[number, number, number]> = [
  [-4, -2, 9],
  [-10, -8, 7],
  [-2, -11, 6],
];

/** Pause between leaving off the right of the window and coming back in from the left. */
const LAP_PAUSE_MS = 900;

/**
 * The company's mark in the cobrand (`useCompany().mark`), with an easter egg: click it and it
 * squashes down like a car revving at the lights, then speeds off the right of the window, and
 * after a moment drives back in from the left and brakes into its place. With reduced motion it
 * stays put.
 */
export function SpeedyCloud({
  mark: Mark,
  className,
}: {
  mark: ComponentType<{ className?: string | undefined }>;
  className?: string | undefined;
}) {
  const car = useRef<HTMLSpanElement>(null);
  const exhaust = useRef<HTMLSpanElement>(null);
  const driving = useRef(false);

  const go = async () => {
    const el = car.current;
    if (!el || driving.current || prefersReducedMotion()) {
      return;
    }
    driving.current = true;
    try {
      const box = el.getBoundingClientRect();
      const toRight = window.innerWidth - box.left + 40;
      const fromLeft = -(box.right + 40);

      await el.animate(WIND_UP, { duration: 520, easing: "ease-out", fill: "forwards" }).finished;

      for (const [index, puff] of [...(exhaust.current?.children ?? [])].entries()) {
        const [x, y] = PUFFS[index] ?? [0, 0];
        // Only opacity and transform, which the compositor animates without layout or paint.
        puff.animate(
          [
            { opacity: 0.7, transform: `translate(${x}px, ${y}px) scale(0.3)` },
            { opacity: 0, transform: `translate(${x - 14}px, ${y - 6}px) scale(1.6)` },
          ],
          { duration: 600, delay: index * 60, easing: "ease-out", fill: "both" },
        );
      }

      await el.animate(
        [
          { transform: "translateX(-2px) skewX(15deg) scale(1.29, 0.67)" },
          { transform: "translateX(6px) skewX(-18deg) scale(1.2, 0.85)", offset: 0.15 },
          { transform: `translateX(${toRight}px) skewX(-24deg) scale(1.45, 0.8)` },
        ],
        { duration: 650, easing: "cubic-bezier(0.55, 0, 0.9, 0.4)", fill: "forwards" },
      ).finished;

      await new Promise((resolve) => {
        setTimeout(resolve, LAP_PAUSE_MS);
      });

      // Back round the world: in from the left at speed, braking hard into its spot.
      await el.animate(
        [
          { transform: `translateX(${fromLeft}px) skewX(-20deg) scale(1.35, 0.85)` },
          { transform: "translateX(10px) skewX(18deg) scale(0.9, 1.1)", offset: 0.7 },
          { transform: "translateX(-3px) skewX(-6deg) scale(1.04, 0.96)", offset: 0.85 },
          { transform: "none" },
        ],
        { duration: 900, easing: "cubic-bezier(0.1, 0.6, 0.3, 1)", fill: "none" },
      ).finished;
    } finally {
      el.getAnimations().forEach((animation) => animation.cancel());
      driving.current = false;
    }
  };

  return (
    // The company's mark is decorative: the cobrand names the company in words.
    <span className={classes.wrap} aria-hidden="true">
      <span className={classes.exhaust} ref={exhaust} aria-hidden="true">
        {PUFFS.map(([, , size], index) => (
          <span key={index} className={classes.puff} style={{ width: size }} />
        ))}
      </span>
      <span ref={car} className={classes.car} onClick={() => void go()}>
        <Mark className={className} />
      </span>
    </span>
  );
}
