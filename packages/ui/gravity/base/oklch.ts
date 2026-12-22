// Conversions between sRGB hex and OKLCH, the space the theme derives accents in (`theme.css`'s
// `oklch(from …)`), for code that needs a color as a value rather than a CSS variable.

/** A color in OKLCH: lightness 0–1, chroma, and hue in degrees. */
export type Oklch = { l: number; c: number; h: number };

function toLinear(channel: number): number {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

function toGamma(channel: number): number {
  const c = Math.min(Math.max(channel, 0), 1);
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
}

/** `#rrggbb` in OKLCH. */
export function hexToOklch(hex: string): Oklch {
  const channel = (i: number) => toLinear(Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = [channel(1), channel(3), channel(5)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    c: Math.hypot(a, bb),
    h: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360,
  };
}

/** An OKLCH color in linear sRGB, unclipped: a channel past 0–1 is outside sRGB. */
export function oklchToLinearRgb({ l: L, c: C, h }: Oklch): [number, number, number] {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** An OKLCH color as `#rrggbb`, clipped to sRGB the way browsers draw it. */
export function oklchToHex(color: Oklch): string {
  return `#${oklchToLinearRgb(color)
    .map((channel) =>
      Math.round(toGamma(channel) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

function outside(channel: number): boolean {
  return channel < 0 || channel > 1;
}

/**
 * An OKLCH color as `#rrggbb`, its chroma lowered until it fits sRGB, as CSS gamut mapping does,
 * so a bright color keeps its lightness and hue rather than clipping toward another.
 */
export function oklchToHexInGamut({ l, c, h }: Oklch): string {
  let chroma = c;
  while (chroma > 0 && oklchToLinearRgb({ l, c: chroma, h }).some(outside)) {
    chroma = Math.max(0, chroma - 0.004);
  }
  return oklchToHex({ l, c: chroma, h });
}

/** WCAG relative luminance of a `#rrggbb` color. */
export function luminance(hex: string): number {
  const channel = (i: number) => toLinear(Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG contrast between two `#rrggbb` colors, 1–21. */
export function contrastRatio(a: string, b: string): number {
  const light = Math.max(luminance(a), luminance(b));
  const dark = Math.min(luminance(a), luminance(b));
  return (light + 0.05) / (dark + 0.05);
}
