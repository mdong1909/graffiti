import { useEffect, useState } from "react";

import { msUntilCleared } from "./emojiBadge.ts";
import type { ProfileEmoji } from "./emojiBadge.ts";

/** setTimeout's longest delay; an emoji clears at most eight days ahead, well under it. */
const MAX_DELAY_MS = 2_147_483_647;

/**
 * Someone's profile emoji while it's set: `null` once its clearing time passes, re-rendering at
 * that moment, so a page left open drops it on time without asking the server.
 */
export function useProfileEmoji(emoji: ProfileEmoji | null | undefined): string | null {
  const [now, setNow] = useState(() => Date.now());
  const clearsAt = emoji?.clearsAt ?? null;
  useEffect(() => {
    if (clearsAt === null) {
      return;
    }
    // Also brings `now` up to date straight away when the clearing time has already passed.
    const ms = Math.max(0, Date.parse(clearsAt) - Date.now());
    const timer = setTimeout(() => setNow(Date.now()), Math.min(ms, MAX_DELAY_MS));
    return () => clearTimeout(timer);
  }, [clearsAt]);
  if (!emoji) {
    return null;
  }
  const left = msUntilCleared(emoji, now);
  return left === null || left > 0 ? emoji.emoji : null;
}
