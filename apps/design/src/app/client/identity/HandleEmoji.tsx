import { VisuallyHidden } from "@mantine/core";

import type { ProfileEmoji } from "./emojiBadge.ts";
import { ProfileEmojiGlyph } from "./ProfileEmojiGlyph.tsx";
import { useProfileEmoji } from "./useProfileEmoji.ts";

/**
 * Their profile emoji after the handle, for screen readers only: the avatar beside it shows it in
 * its corner, so sighted people don't see it twice.
 */
export function HandleEmoji({ emoji }: { emoji: ProfileEmoji | null | undefined }) {
  const shown = useProfileEmoji(emoji);
  return shown && emoji ? (
    <VisuallyHidden>
      {"Profile emoji: "}
      <ProfileEmojiGlyph emoji={emoji} plain />
    </VisuallyHidden>
  ) : null;
}
