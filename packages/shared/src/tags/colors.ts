import { readableText, tint } from "../theme/color.ts";
import type { ToolColor, ToolColorStyle } from "../theme/color.ts";

/**
 * The colors a tag can have. Neither orange nor red: on a file they mean it's waiting for a signature, or was rejected.
 * New tags take them in this order, so tags added one after another don't look alike.
 */
export const TAG_COLORS = [
  "blue",
  "lime",
  "pink",
  "teal",
  "violet",
  "yellow",
  "indigo",
  "green",
  "grape",
  "cyan",
  "plum",
] as const satisfies ReadonlyArray<ToolColor>;

export type TagColor = (typeof TAG_COLORS)[number];

/** For a new tag: the color the fewest other tags have. */
export const pickTagColor = (used: ReadonlyArray<string>): TagColor => {
  const count = (color: TagColor) => used.filter((each) => each === color).length;

  return TAG_COLORS.reduce((best, color) => (count(color) < count(best) ? color : best));
};

/** A tag's words and the tint behind them. Gray when its color isn't known. */
export const tagColorVars = (color: TagColor | undefined): ToolColorStyle => {
  const name = color ?? "gray";

  return {
    "--tool-color": readableText(name),
    "--tool-tint": tint(name),
  };
};
