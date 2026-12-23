import { useReducedMotion } from "@graffiti/ui/theme/reducedMotion";
import type { CSSProperties, Ref } from "react";

import { emojiFrame } from "../../client/emoji/emojiDisplay.ts";

/** What drawing a company emoji takes: its name, its file, and an animation's first frame. */
export type EmojiImageSource = {
  name: string;
  src: string;
  stillSrc?: string | null | undefined;
};

/**
 * A company emoji's image, wherever one is drawn: the picker, the tool's grid and pages, the
 * homepage, reactions, `:name:` in text and the editor, and avatars. It alone chooses the
 * frame: an animation plays everywhere, and people who ask for less motion see its first frame
 * (`emojiFrame`). It loads lazily, so a long grid of animations only fetches what's in view.
 * `size` sets its box; leave it out when `className` does. `alt` defaults to its `:name:`;
 * pass `""` where the text beside it already names it.
 */
export function EmojiImage({
  emoji,
  size,
  alt,
  title,
  className,
  style,
  ref,
}: {
  emoji: EmojiImageSource;
  size?: number | string | undefined;
  alt?: string | undefined;
  title?: string | undefined;
  className?: string | undefined;
  style?: CSSProperties | undefined;
  ref?: Ref<HTMLImageElement> | undefined;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <img
      ref={ref}
      src={emojiFrame(emoji, reduceMotion)}
      alt={alt ?? `:${emoji.name}:`}
      title={title}
      width={typeof size === "number" ? size : undefined}
      height={typeof size === "number" ? size : undefined}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={className}
      style={
        size === undefined
          ? style
          : {
              width: size,
              height: size,
              objectFit: "contain",
              display: "inline-block",
              verticalAlign: "middle",
              ...style,
            }
      }
    />
  );
}
