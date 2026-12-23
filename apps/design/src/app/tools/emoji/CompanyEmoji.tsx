import { Link } from "@void/react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import { EmojiHoverCard } from "./EmojiHoverCard.tsx";
import { EmojiImage } from "./EmojiImage.tsx";
import { emojiHref } from "./reference.ts";
import { isEmojiFileUrl } from "./rules.ts";

/** A little taller than the text it sits in, as `:name:` in a sentence draws. */
const INLINE: CSSProperties = {
  width: "1.375em",
  height: "1.375em",
  objectFit: "contain",
  verticalAlign: "-0.3em",
};

/** What makes an emoji part of something already clickable, so it adds no link of its own. */
const CLICKABLE =
  "a[href], button, input, select, textarea, label, summary, [role=button], [role=link], [role=menuitem], [role=option], [role=tab], [role=checkbox], [role=radio]";

/**
 * A company emoji wherever one is drawn: in Markdown and the editor (`:name:`), a profile's
 * emoji, and anything else that shows one in a line of text. It links to the emoji's page and
 * shows its card on hover (`EmojiHoverCard`), unless it sits inside a link or a control, or is
 * `plain`, where it's only the image named by its `:name:`. `name` is the name the text used,
 * which may be an old one: the page moves to the current name, and the card says it was
 * renamed. The name as text if the images aren't Graffiti's.
 */
export function CompanyEmoji({
  name,
  src,
  stillSrc,
  style,
  caption,
  plain = false,
}: {
  name: string;
  src: string;
  stillSrc: string | null;
  /** The image's size and alignment, when not the inline default. */
  style?: CSSProperties;
  /** A line of its own on the card, like when a profile emoji clears. */
  caption?: ReactNode;
  /** Only the image: for decoration, or where whatever holds it is the link. */
  plain?: boolean;
}) {
  const image = useRef<HTMLImageElement>(null);
  // Known only once it's in the page, so the server draws the image alone and the link follows.
  const [linked, setLinked] = useState(false);
  useEffect(() => {
    if (!plain && image.current && !image.current.parentElement?.closest(CLICKABLE)) {
      setLinked(true);
    }
  }, [plain]);
  if (!isEmojiFileUrl(src) || (stillSrc !== null && !isEmojiFileUrl(stillSrc))) {
    return `:${name}:`;
  }
  const drawn = (
    <EmojiImage
      ref={image}
      emoji={{ name, src, stillSrc }}
      title={linked || plain ? undefined : `:${name}:`}
      style={{ ...INLINE, ...style }}
    />
  );
  if (!linked) {
    return drawn;
  }
  return (
    <EmojiHoverCard emoji={{ name, src, stillSrc }} caption={caption}>
      <Link href={emojiHref(name)} style={{ color: "inherit" }}>
        {drawn}
      </Link>
    </EmojiHoverCard>
  );
}
