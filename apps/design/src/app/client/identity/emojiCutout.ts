import { avatarEmojiMetrics } from "./emojiBadge.ts";
import type { ProfileEmoji } from "./emojiBadge.ts";

/**
 * The cutout around a standard emoji on an avatar: the gap follows the emoji's own outline, not
 * a circle. The emoji is drawn into an SVG image, and that image, stamped nine times (in the
 * middle and eight ways around a circle as wide as the gap), is cut out of the avatar with mask
 * layers. The badge draws the same image, so the emoji and its cutout can't drift apart.
 *
 * Each emoji at each avatar size is one CSS rule, shared by every avatar wearing it, so the
 * browser parses the ten mask layers once rather than once per avatar. The rules sit behind
 * `@supports`; browsers without mask compositing keep the still circle notch from
 * `AvatarEmoji.module.css`. A company emoji, drawn as an image, gets no cutout at all.
 */

const EMOJI_FONT = "'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
/** The eight directions each stamp is pushed in, in degrees. */
const STAMP_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

/**
 * How the avatar is cut for its corner: a standard emoji gets the stamped cutout, a company
 * emoji's image none, and the empty slot on your own avatar (no emoji shown) the circle it is.
 */
export function emojiCornerCut(shown: ProfileEmoji | null): "stamp" | "circle" | "none" {
  if (!shown) {
    return "circle";
  }
  return shown.src ? "none" : "stamp";
}

/** Where the emoji's image sits on an avatar `avatarSize` wide, `null` where there's no emoji. */
export function emojiCutoutGeometry(avatarSize: number) {
  const metrics = avatarEmojiMetrics(avatarSize);
  if (!metrics) {
    return null;
  }
  const gap = metrics.notch - metrics.size / 2;
  // The image is padded so a glyph that fills its box isn't clipped when stamped.
  const pad = Math.ceil(gap) + 1;
  const box = metrics.size + pad * 2;
  return {
    size: metrics.size,
    gap,
    box,
    /** The image's top-left corner, from the avatar's. */
    left: avatarSize - metrics.offset - box / 2,
    top: metrics.offset - box / 2,
  };
}

/** The image's offsets for each stamp: none, then `gap` out in each of eight directions. */
export function stampOffsets(gap: number): Array<[number, number]> {
  return [
    [0, 0],
    ...STAMP_ANGLES.map((deg): [number, number] => [
      round(Math.cos((deg * Math.PI) / 180) * gap),
      round(Math.sin((deg * Math.PI) / 180) * gap),
    ]),
  ];
}

/** The emoji alone, centered in a transparent square `box` wide, as a CSS `url(...)`. */
export function emojiImage(emoji: string, size: number, box: number): string {
  const text = emoji.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}" viewBox="0 0 ${box} ${box}">` +
    `<text x="${box / 2}" y="${box / 2}" font-size="${size * 0.92}" text-anchor="middle" dominant-baseline="central" font-family="${EMOJI_FONT}">${text}</text>` +
    `</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** A name for an emoji at an avatar size, safe in a CSS attribute selector: `28-1f680`. */
export function emojiCutoutKey(emoji: string, avatarSize: number): string {
  const points = Array.from(emoji, (char) => (char.codePointAt(0) ?? 0).toString(16));
  return `${avatarSize}-${points.join("-")}`;
}

export type EmojiCutout = {
  /** Set as `data-emoji-cutout` on `AvatarEmoji`'s root; the rules match it. */
  key: string;
  css: string;
};

/**
 * The stylesheet for one emoji at one avatar size: the avatar's mask, the same mask with the
 * presence dot's notch when the dot is showing, and the badge drawn from the stamped image.
 * `null` where the avatar is too small for an emoji.
 */
export function emojiCutout(emoji: string, avatarSize: number): EmojiCutout | null {
  const geometry = emojiCutoutGeometry(avatarSize);
  if (!geometry) {
    return null;
  }
  const { size, gap, box, left, top } = geometry;
  const key = emojiCutoutKey(emoji, avatarSize);
  const image = emojiImage(emoji, size, box);
  const stamps = stampOffsets(gap);
  const full = "linear-gradient(#000 0 0)";
  // The stamps added together, then cut out of a solid layer above them.
  const layers = {
    image: [full, ...stamps.map(() => image)],
    position: ["0 0", ...stamps.map(([x, y]) => `${px(left + x)} ${px(top + y)}`)],
    size: ["100% 100%", ...stamps.map(() => `${box}px ${box}px`)],
    composite: ["exclude", ...stamps.map(() => "add")],
  };
  // The presence dot's notch, from the variables `AvatarBadge` sets, intersected on top.
  const notch = "calc(var(--avatar-badge-size) / 2 + var(--avatar-badge-gap))";
  const at = "calc(100% - var(--avatar-badge-size) / 2)";
  const dot = `radial-gradient(circle at ${at} ${at}, transparent ${notch}, #000 calc(${notch} + 0.5px))`;
  const mask = (
    extra: Array<{ image: string; position: string; size: string; composite: string }>,
  ) => {
    const all = (field: keyof typeof layers) => [
      ...extra.map((layer) => layer[field]),
      ...layers[field],
    ];
    return [
      `mask-image: ${all("image").join(", ")};`,
      `mask-position: ${all("position").join(", ")};`,
      `mask-size: ${all("size").join(", ")};`,
      "mask-repeat: no-repeat;",
      `mask-composite: ${all("composite").join(", ")};`,
    ].join(" ");
  };
  // `:root` and the attribute outrank the module's circle notch, which stays as the fallback.
  const root = `:root [data-emoji-cutout="${key}"]`;
  const css = [
    "@supports (mask-composite: exclude) {",
    `${root} .mantine-Avatar-root { ${mask([])} }`,
    `${root} [data-avatar-badge][data-shape="circle"] > .mantine-Avatar-root { ${mask([{ image: dot, position: "0 0", size: "100% 100%", composite: "intersect" }])} }`,
    `${root} [data-avatar-emoji] { font-size: 0; background: ${image} center / ${box}px ${box}px no-repeat; }`,
    "}",
  ].join("\n");
  return { key, css };
}

/** To the hundredth, and never `-0`. */
function round(n: number): number {
  return Math.round(n * 100) / 100 + 0;
}

function px(n: number): string {
  return `${round(n)}px`;
}
