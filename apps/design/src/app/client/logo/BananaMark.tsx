import type { SVGProps } from "react";

/**
 * The banana's pose: drawn lying on its back with its stem at the right, which read as a smile,
 * then turned 35° about its middle so it rises to the right, stem up, as a banana is held.
 */
const BANANA_TILT = "rotate(-35 50.5 23.8)";

/**
 * The turned banana's box, tight at the sides and as tall as 58 of its units, so it draws about as
 * large as it did lying flat rather than shrinking to fit its taller diagonal. Its body sits on the
 * box's bottom, on the text's baseline, and its stem rises above the top like an ascender.
 */
const BANANA_VIEW_BOX = "4 -8 79 58";

/** The banana's body, between its outer curve along the bottom and its inner curve on top. */
const BODY = "M5 9C9 46 66 60 93 17C95 14 92 10 89 13C66 37 28 33 11 8C9 5 5 6 5 9Z";

/** A lighter band along the inner curve, where light catches it. */
const SHINE = "M13 15C26 36 62 40 82 24C64 33 31 30 13 15Z";

/**
 * Demo mode's company mark, Banana Inc's banana, standing in for Cloudflare's cloud (`DEMO_COMPANY`).
 * It's drawn, not traced from anyone's logo. 18px tall until styles size it, like the cloud.
 */
export function BananaMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox={BANANA_VIEW_BOX}
      fill="none"
      aria-hidden="true"
      width="24.5"
      height="18"
      overflow="visible"
      {...props}
    >
      <g transform={BANANA_TILT}>
        <path fill="#F2B705" d={BODY} />
        <path fill="#FFD84D" d={SHINE} />
        <path fill="#6B4A12" d="M87 15L91 4L96 5L94 18Z" />
        <path fill="#6B4A12" d="M5 9C5 6 9 5 11 8L8 11Z" />
      </g>
    </svg>
  );
}
