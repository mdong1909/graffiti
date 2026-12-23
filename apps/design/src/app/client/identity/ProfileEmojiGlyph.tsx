import type { ReactNode } from "react";

import { CompanyEmoji } from "../../tools/emoji/CompanyEmoji.tsx";
import type { ProfileEmoji } from "./emojiBadge.ts";

/** The surrounding text's size, sitting on its baseline. */
const GLYPH = { width: "1em", height: "1em", verticalAlign: "-0.125em" };

/**
 * A profile emoji drawn at the surrounding text's size: the emoji itself, or a company emoji
 * (`CompanyEmoji`, linking to its page with its card, unless `plain`).
 */
export function ProfileEmojiGlyph({
  emoji,
  plain = false,
  caption,
}: {
  emoji: ProfileEmoji;
  /** Only the image, for an avatar's corner and other decoration. */
  plain?: boolean;
  /** A line of its own on a company emoji's card. */
  caption?: ReactNode;
}) {
  const name = /^:(.+):$/.exec(emoji.emoji)?.[1];
  if (!emoji.src || !name) {
    return emoji.emoji;
  }
  return (
    <CompanyEmoji
      name={name}
      src={emoji.src}
      stillSrc={emoji.stillSrc ?? null}
      style={GLYPH}
      plain={plain}
      caption={caption}
    />
  );
}
