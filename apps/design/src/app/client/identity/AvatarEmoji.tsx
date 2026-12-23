import { pageNonce } from "@graffiti/client/csp/nonce.ts";
import type { CSSProperties, ReactNode } from "react";

import { avatarEmojiMetrics } from "./emojiBadge.ts";
import type { ProfileEmoji } from "./emojiBadge.ts";
import { emojiCornerCut, emojiCutout } from "./emojiCutout.ts";
import { ProfileEmojiGlyph } from "./ProfileEmojiGlyph.tsx";
import { useProfileEmoji } from "./useProfileEmoji.ts";

import classes from "./AvatarEmoji.module.css";

/**
 * Someone's profile emoji across the top-right corner of their avatar, opposite the presence
 * dot. A standard emoji sits in a cutout that follows its outline (`emojiCutout.ts`), a company
 * emoji's image sits on the photo with no cutout, and the empty slot on your own avatar sits in a
 * round notch. Wraps the avatar (with its presence dot, if any); draws nothing extra on avatars
 * under 20px, or once the emoji has cleared. `slot` fills the corner when there's no emoji, like
 * the add button on your own profile. The
 * corner is decoration: the name and handle beside the avatar carry the emoji for screen readers.
 */
export function AvatarEmoji({
  emoji,
  size,
  slot,
  children,
}: {
  emoji: ProfileEmoji | null | undefined;
  /** The avatar's width in pixels. */
  size: number;
  slot?: ReactNode;
  children: ReactNode;
}) {
  const shown = useProfileEmoji(emoji);
  const metrics = avatarEmojiMetrics(size);
  const corner = shown && emoji ? <ProfileEmojiGlyph emoji={emoji} plain /> : slot;
  if (!metrics) {
    return children;
  }
  const style: CSSProperties & Record<`--emoji-${string}`, string> = {
    "--emoji-size": `${metrics.size}px`,
    "--emoji-offset": `${metrics.offset}px`,
    "--emoji-notch": `${metrics.notch}px`,
  };
  const cut = emojiCornerCut(shown && emoji ? emoji : null);
  // One rule per emoji and avatar size, shared by every avatar wearing it: React keeps a single
  // copy of each `<style href>` in the document's head, server rendering included.
  const cutout = corner && cut === "stamp" && emoji ? emojiCutout(emoji.emoji, size) : null;
  // Without a corner the wrapper stays, laid out as if it weren't there, so an emoji arriving
  // after the page shows (or clearing) keeps the avatar where it is rather than drawing it again.
  return (
    <span
      className={corner ? `${classes.root} ${cut === "none" ? "" : classes.notched}` : classes.bare}
      style={corner ? style : undefined}
      data-emoji-cutout={cutout?.key}
    >
      {cutout && (
        <style href={`emoji-cutout-${cutout.key}`} precedence="emoji-cutout" nonce={pageNonce()}>
          {cutout.css}
        </style>
      )}
      {children}
      {corner && (
        <span
          className={`${classes.emoji} ${shown ? "" : classes.slot}`}
          aria-hidden={shown !== null}
          data-avatar-emoji
        >
          {corner}
        </span>
      )}
    </span>
  );
}
