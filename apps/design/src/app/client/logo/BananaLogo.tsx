import type { CompanyLogoProps } from "@graffiti/ui/company";

import { BananaMark } from "./BananaMark.tsx";

/** The drawing's size: the banana, a gap, then the name, sized by height. */
const WIDTH = 300;
const HEIGHT = 52;

/**
 * Demo mode's whole company logo, Banana Inc's banana beside its name, standing in for
 * Cloudflare's logo on the new tab page (`DEMO_COMPANY`). The name is in `currentColor`.
 */
export function BananaLogo({ height, className, decorative = false }: CompanyLogoProps) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      height={height}
      width={height === undefined ? undefined : (height * WIDTH) / HEIGHT}
      className={className}
      overflow="visible"
      {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": "Banana Inc" })}
    >
      <BananaMark width={71} height={HEIGHT} />
      <text
        x="83"
        y="40"
        fill="currentColor"
        fontSize="42"
        fontWeight="700"
        letterSpacing="-1.5"
        style={{ fontFamily: "inherit" }}
      >
        Banana Inc
      </text>
    </svg>
  );
}
