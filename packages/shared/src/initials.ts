import { graphemes } from "./format/format.js";

/** The first `count` characters of `word` as a reader counts them: an emoji or accented letter is one. */
function leading(word: string, count: number): Array<string> {
  return graphemes(word).slice(0, count);
}

/**
 * The initials an avatar draws for `name`, as Mantine's `Avatar` picks them: the first two
 * characters of a one-word name, else the first of each of its first two words, uppercased.
 * Characters are graphemes, so a flag, a family emoji, or a letter with a combining accent is
 * never cut in half: `avatarInitials("🇯🇵 Travel")` is `"🇯🇵T"`. `letters` caps how many: one for an
 * avatar too small to fit two.
 */
export function avatarInitials(name: string, letters: 1 | 2 = 2): string {
  const words = name.normalize("NFC").trim().split(/\s+/).filter(Boolean);
  const picked =
    words.length === 1
      ? leading(words[0] ?? "", 2)
      : words.slice(0, 2).flatMap((word) => leading(word, 1));
  return picked.slice(0, letters).join("").toUpperCase();
}
