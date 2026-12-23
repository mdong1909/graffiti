import { useId } from "react";

import type { MarkSize } from "./Mark.tsx";

/**
 * Graffiti's own mark: a tree in a building's archway. The tree is filled with moving spruce, and the
 * arch and trunk take the color of the text around them, so they turn white in dark. Beside its name
 * it's decorative; alone, give it a `label`.
 */
export function GraffitiMark({
  size = "sm",
  label,
  className,
}: {
  size?: MarkSize | undefined;
  label?: string | undefined;
  className?: string | undefined;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={SIZES[size]}
      height={SIZES[size]}
      fill="none"
      className={className}
      data-mark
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
  const id = useId();

  return (
    <>
      <defs>
        <clipPath id={`${id}-crown`}>
          <path d="M23 41a8.5 8.5 0 0 1 -1.5 -16.5a10.5 10.5 0 0 1 21 0a8.5 8.5 0 0 1 -1.5 16.5Z" />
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
      <path
        d="M8 59V28a24 24 0 0 1 48 0V59M32 47V59M22 59H42"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  );
}

/** `Mark`'s boxes, so it lines up with one. */
const SIZES = {
  xs: 20,
  sm: 28,
  md: 40,
  lg: 56,
} as const satisfies Record<MarkSize, number>;
