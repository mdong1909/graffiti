/** A company emoji's images: the file itself, and for an animation its first frame. */
export type EmojiFrames = { src: string; stillSrc?: string | null | undefined };

/**
 * The image to draw for a company emoji: the file itself, so an animation plays, or its first
 * frame for people who ask for less motion.
 */
export function emojiFrame(emoji: EmojiFrames, reduceMotion: boolean): string {
  return reduceMotion && emoji.stillSrc ? emoji.stillSrc : emoji.src;
}

/** What an emoji's tip shows, and its accessible name says the same. */
export type EmojiTip = {
  /** `:party-parrot:` for a company emoji, "grinning face" for a standard one. */
  name: string;
  /** Its aliases as shortcodes, `:pp:, :parrot:`, or `null` when it has none. */
  also: string | null;
  accessibleName: string;
};

/**
 * The tip for an emoji in the picker: a company emoji's `:name:` and its aliases, or a
 * standard emoji's label.
 */
export function emojiTip(
  label: string,
  custom?: { shortcode: string; aliases?: ReadonlyArray<string> },
): EmojiTip {
  if (!custom) {
    return { name: label, also: null, accessibleName: label };
  }
  const also = custom.aliases?.length
    ? custom.aliases.map((alias) => `:${alias}:`).join(", ")
    : null;
  return {
    name: custom.shortcode,
    also,
    accessibleName: also ? `${custom.shortcode}, also ${also}` : custom.shortcode,
  };
}
