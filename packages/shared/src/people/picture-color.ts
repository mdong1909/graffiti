/** What a picture with no color of its own gives, such as a black and white logo. */
export const NEUTRAL_PICTURE_COLOR = "#808080";

/** How far apart a pixel's channels are, of 255, before it counts as a color and not a gray. */
const MIN_COLORFULNESS = 40;

/** The share of a picture's visible pixels that must be in color, so a stray speck doesn't name it. */
const MIN_COLORED_SHARE = 0.01;

const HUE_GROUPS = 24;

/**
 * The color a picture is mostly in, as `#rrggbb`: the hue with the most color in it, so a logo's own color wins over the
 * white, black or gray around it. Takes RGBA bytes, as a canvas gives them.
 */
export const findPictureColor = (pixels: ArrayLike<number>): string => {
  const groups = Array.from({ length: HUE_GROUPS }, () => ({
    weight: 0,
    red: 0,
    green: 0,
    blue: 0,
  }));
  let visible = 0;
  let colored = 0;

  for (let index = 0; index + 3 < pixels.length; index += 4) {
    const [red = 0, green = 0, blue = 0, alpha = 0] = [
      pixels[index],
      pixels[index + 1],
      pixels[index + 2],
      pixels[index + 3],
    ];

    if (alpha < 128) {
      continue;
    }

    visible += 1;

    const colorfulness = Math.max(red, green, blue) - Math.min(red, green, blue);

    if (colorfulness < MIN_COLORFULNESS) {
      continue;
    }

    colored += 1;

    // Half a group round, so pure red is in the middle of one and not split between the first and the last.
    const group = groups[Math.round((findHue(red, green, blue) / 360) * HUE_GROUPS) % HUE_GROUPS];

    if (group) {
      group.weight += colorfulness;
      group.red += red * colorfulness;
      group.green += green * colorfulness;
      group.blue += blue * colorfulness;
    }
  }

  if (colored === 0 || colored < visible * MIN_COLORED_SHARE) {
    return NEUTRAL_PICTURE_COLOR;
  }

  const main = groups.reduce((most, group) => (group.weight > most.weight ? group : most));

  return `#${[main.red, main.green, main.blue]
    .map((sum) =>
      Math.round(sum / main.weight)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
};

/** Degrees from 0 up to 360. Only for a color: a gray has no hue. */
const findHue = (red: number, green: number, blue: number) => {
  const max = Math.max(red, green, blue);
  const range = max - Math.min(red, green, blue);
  const sixth =
    max === red
      ? (green - blue) / range
      : max === green
        ? (blue - red) / range + 2
        : (red - green) / range + 4;

  return (sixth * 60 + 360) % 360;
};
