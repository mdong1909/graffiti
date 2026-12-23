// @ts-nocheck -- it reads records, and there is no server to type them yet

import { parseShortcode } from "../../shared/emoji-name.ts";
import { EmojiImage } from "../../tools/emoji/EmojiImage.tsx";
import { useCompanyEmoji } from "../../tools/emoji/useCompanyEmoji.ts";

import classes from "./reactions.module.css";

/**
 * A reaction's emoji at `size` pixels: a company emoji's image for `:name:`, else the character.
 * A company emoji since deleted shows its name.
 */
export function ReactionEmoji({ emoji, size = 16 }: { emoji: string; size?: number }) {
  const { byShortcode } = useCompanyEmoji();
  const shortcode = parseShortcode(emoji);
  const entry = shortcode ? byShortcode.get(emoji) : undefined;
  if (entry) {
    return (
      <EmojiImage
        emoji={entry}
        alt={emoji}
        className={classes.image}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className={classes.glyph}
      style={{ fontSize: shortcode ? undefined : size - 2 }}
      role="img"
      aria-label={emoji}
    >
      {emoji}
    </span>
  );
}
