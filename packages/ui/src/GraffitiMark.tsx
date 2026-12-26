import { useEffect, useId, useRef, useState } from "react";

import type { MarkSize } from "./Mark.tsx";
import { prefersReducedMotion } from "./theme/reducedMotion.ts";

import classes from "./GraffitiMark.module.css";

/**
 * Graffiti's own mark: a tree in a building's archway. The tree is filled with moving spruce, and the
 * arch and trunk take the color of the text around them, so they turn white in dark. Beside its name
 * it's decorative; alone, give it a `label`. With `swayOnHover`, a mouse over it, or over the link it's
 * in, sways the tree once, as if in a breeze.
 */
export function GraffitiMark({
  size = "sm",
  label,
  swayOnHover = false,
  className,
}: {
  size?: MarkSize | undefined;
  label?: string | undefined;
  swayOnHover?: boolean | undefined;
  className?: string | undefined;
}) {
  const mark = useRef<SVGSVGElement>(null);
  const [isSwaying, setIsSwaying] = useState(false);

  useEffect(() => {
    const trigger = mark.current?.closest("a") ?? mark.current;

    if (!swayOnHover || !trigger) {
      return undefined;
    }

    const onPointerEnter = (event: Event) => {
      const isTouch = "pointerType" in event && event.pointerType === "touch";

      // Without motion there's no animation, so nothing would end the sway.
      if (!isTouch && !prefersReducedMotion()) {
        setIsSwaying(true);
      }
    };

    trigger.addEventListener("pointerenter", onPointerEnter);

    return () => trigger.removeEventListener("pointerenter", onPointerEnter);
  }, [swayOnHover]);

  return (
    <svg
      ref={mark}
      viewBox="0 0 64 64"
      width={SIZES[size]}
      height={SIZES[size]}
      fill="none"
      className={className}
      data-mark
      data-swaying={isSwaying || undefined}
      onAnimationEnd={() => setIsSwaying(false)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <GraffitiMarkDrawing />
    </svg>
  );
}

/** The mark's shapes on their 64 by 64 grid, for a drawing that has the mark in it (`GraffitiLogo`). */
export function GraffitiMarkDrawing() {
  return (
    <>
      <GraffitiMarkTree />
      <GraffitiMarkArch />
    </>
  );
}

/** The mark's arch and the ground under it. */
export function GraffitiMarkArch() {
  return <path d="M8 59V28a24 24 0 0 1 48 0V59M22 59H42" {...LINE} />;
}

/** The outline of the tree's crown, filled with whatever color it's given. */
export function GraffitiMarkCrown({ fill }: { fill?: string | undefined }) {
  return (
    <path
      d="M23 41a8.5 8.5 0 0 1 -1.5 -16.5a10.5 10.5 0 0 1 21 0a8.5 8.5 0 0 1 -1.5 16.5Z"
      fill={fill}
    />
  );
}

/** The mark's tree, for a drawing that moves it apart from the arch (`TreeLoader`). */
export function GraffitiMarkTree() {
  return (
    <g className={classes.tree}>
      <path d="M32 47V59" {...LINE} />
      <g className={classes.crown}>
        <GraffitiMarkFoliage />
      </g>
    </g>
  );
}

export function GraffitiMarkFoliage() {
  const id = useId();

  return (
    <>
      <defs>
        <clipPath id={`${id}-crown`}>
          <GraffitiMarkCrown />
        </clipPath>
        <filter id={`${id}-blur`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <g clipPath={`url(#${id}-crown)`}>
        <rect width="64" height="64" fill="#12834b" />
        <g filter={`url(#${id}-blur)`}>
          <ellipse cx="17" cy="24" rx="6" ry="24" fill="#04502d" transform="rotate(35 17 24)" />
          <ellipse cx="28" cy="58" rx="5" ry="16" fill="#04502d" transform="rotate(35 28 58)" />
          <ellipse cx="45" cy="30" rx="5" ry="20" fill="#a5d64c" transform="rotate(35 45 30)" />
          <ellipse cx="36" cy="10" rx="3" ry="10" fill="#d9f08a" transform="rotate(35 36 10)" />
          <ellipse cx="50" cy="52" rx="4" ry="10" fill="#5fbf5a" transform="rotate(35 50 52)" />
        </g>
      </g>
    </>
  );
}

const LINE = {
  stroke: "currentColor",
  strokeWidth: 4,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** `Mark`'s boxes, so it lines up with one. */
const SIZES = {
  xs: 20,
  sm: 28,
  md: 40,
  lg: 56,
} as const satisfies Record<MarkSize, number>;
