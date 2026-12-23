import { Suspense } from "react";

import { EmojiPicker } from "../../client/emoji/EmojiPicker.tsx";
import type { ProfileEmoji } from "../../client/identity/emojiBadge.ts";
import { useCompanyEmoji } from "../emoji/useCompanyEmoji.ts";

/** A company emoji's images, sent along with a pick so an optimistic avatar can draw it. */
export type EmojiImages = Pick<ProfileEmoji, "src" | "stillSrc">;

/**
 * The emoji picker for a profile emoji, with the company's own emoji in its Cloudflare category
 * once they load, counting each pick. Until then it offers the standard set.
 */
export function CompanyEmojiPicker({
  selected,
  onSelect,
  height,
  autoFocus = false,
}: {
  selected: string | null;
  onSelect: (emoji: string, images: EmojiImages) => void;
  height?: number | undefined;
  /** Focuses the search box on mount, for a picker that opens in a popover. */
  autoFocus?: boolean;
}) {
  return (
    <Suspense
      fallback={
        <EmojiPicker
          selected={selected}
          height={height}
          autoFocus={autoFocus}
          onSelect={(next) => onSelect(next, NO_IMAGES)}
        />
      }
    >
      <WithCompanyEmoji
        selected={selected}
        onSelect={onSelect}
        height={height}
        autoFocus={autoFocus}
      />
    </Suspense>
  );
}

const NO_IMAGES: EmojiImages = { src: null, stillSrc: null };

function WithCompanyEmoji({
  selected,
  onSelect,
  height,
  autoFocus = false,
}: {
  selected: string | null;
  onSelect: (emoji: string, images: EmojiImages) => void;
  height?: number | undefined;
  /** Focuses the search box on mount, for a picker that opens in a popover. */
  autoFocus?: boolean;
}) {
  const { custom, byShortcode, recordPick } = useCompanyEmoji();
  return (
    <EmojiPicker
      selected={selected}
      custom={custom}
      height={height}
      autoFocus={autoFocus}
      onSelect={(next) => {
        const entry = byShortcode.get(next);
        if (entry) {
          recordPick(next);
        }
        onSelect(next, { src: entry?.src ?? null, stillSrc: entry?.stillSrc ?? null });
      }}
    />
  );
}
