import { useId } from "react";
import type { CSSProperties, ReactNode } from "react";

import { GraffitiMarkDrawing } from "./GraffitiMark.tsx";

import classes from "./GraffitiLogo.module.css";

/**
 * Graffiti's logo: its name in Gravity's wide capitals, then its mark, as Gravity's logo is ordered.
 * It takes the color of the text around it. Size it by height from `className`; the capitals are
 * three fifths of that and sit at its middle, so it centers in a row by its letters.
 */
export function GraffitiLogo({
  className,
  mark,
  letterOffset,
}: {
  className?: string | undefined;
  mark?: ReactNode;
  letterOffset?: number | undefined;
}) {
  const id = useId();
  const edge: CSSProperties & { "--graffiti-logo-edge": string } = {
    "--graffiti-logo-edge": `url(#${id})`,
  };

  return (
    <svg viewBox="0 -5 140.5 25" fill="none" className={className} role="img" aria-label="Graffiti">
      <defs>
        <filter
          id={id}
          x="-10%"
          y="-20%"
          width="120%"
          height="140%"
          colorInterpolationFilters="sRGB"
        >
          <feOffset in="SourceAlpha" dy={-0.5} result="raised" />
          <feComposite in="SourceAlpha" in2="raised" operator="out" result="lower" />
          <feGaussianBlur in="lower" stdDeviation={0.3} result="soft" />
          <feComposite in="soft" in2="SourceAlpha" operator="in" result="inside" />
          <feFlood floodColor="#2f8f5b" floodOpacity="0.85" />
          <feComposite in2="inside" operator="in" result="shade" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="shade" />
          </feMerge>
        </filter>
      </defs>
      <g
        className={classes.letters}
        style={edge}
        transform={letterOffset ? `translate(${letterOffset} 0)` : undefined}
      >
        {LETTERS.map(({ d, x }) => (
          <path
            key={x}
            d={d}
            transform={`translate(${x} 0)`}
            fill="currentColor"
            fillRule="evenodd"
          />
        ))}
      </g>
      {/* The arch's feet stand on the letters' baseline. */}
      <g transform="translate(121.86 -4.79) scale(0.3203)">{mark ?? <GraffitiMarkDrawing />}</g>
    </svg>
  );
}

// G, R, A, I and T are the letters of Gravity's wordmark, whose own R, I and T come from VoidZero's logos.
// F is drawn to match: the T's 3.56 bar, and the 4.97 stem they all share. Capitals are 15 units tall.
const F = "M0 0.249H14.2V3.813H4.973V6.35H13V9.914H4.973V14.751H0Z";
const I = "M0 14.751V0.249H4.973V14.751H0Z";

const LETTERS = [
  {
    d: "M9.137 0C14.606 0 17.921 2.155 17.921 6.02V6.06H12.658V6.02C12.658 4.38 11.56 3.563 9.137 3.563C6.381 3.563 5.076 4.807 5.076 7.5C5.076 10.193 6.381 11.416 9.137 11.416C11.32 11.416 12.68 10.85 13.06 9.95H9.55V6.78H17.921V14.751H13.78L13.52 13.42C12.35 14.52 10.82 15 8.75 15C3.02 15 0 12.41 0 7.5C0 2.59 3.129 0 9.137 0Z",
    x: 0,
  },
  {
    d: "M11.333 0.249C14.648 0.249 16.533 1.968 16.533 4.993C16.533 6.733 15.704 8.018 14.42 8.764L16.596 14.751H11.313L9.8 10.048H4.973V14.751H0V0.249H11.333ZM4.973 6.63H9.924C10.939 6.63 11.437 6.091 11.437 5.138C11.436 4.185 10.939 3.667 9.924 3.667H4.973V6.63Z",
    x: 19.821,
  },
  {
    d: "M5.718 0.249H12.348L18.066 14.751H12.62L11.68 11.95H6.386L5.446 14.751H0L5.718 0.249ZM9.033 3.95L7.34 8.85H10.726L9.033 3.95Z",
    x: 36.967,
  },
  { d: F, x: 56.5 },
  { d: F, x: 72.2 },
  { d: I, x: 87.9 },
  { d: "M16.119 3.813H10.545V14.751H5.573V3.813H0V0.249H16.119V3.813Z", x: 94.8 },
  { d: I, x: 112.8 },
];
