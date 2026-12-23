import { graphemes } from "@graffiti/shared/format/format.js";
import { timeZoneId, wallClock } from "@graffiti/shared/time/time.ts";
import { z } from "zod";

import { parseShortcode } from "./emoji-name.ts";
import { instantFor } from "./timezone.ts";

/**
 * The emoji someone sets on their profile, shown on the corner of their avatar everywhere. One
 * real emoji only: what Unicode recommends for general interchange (`RGI_Emoji`), so flags,
 * keycaps, skin tones and the official ZWJ sequences pass, while text, markup, two emoji or a
 * made-up chain of joined emoji don't. Or one of the company's own emoji, as `:name:`, which the
 * server checks exists and stores with its id. Plain data and pure functions, for browser and
 * worker.
 */

/** Longer than any RGI emoji (the longest family sequences are 11 UTF-16 units) with room to spare. */
const MAX_LENGTH = 32;

// `new RegExp` because the `v` flag is newer than the TypeScript target; every browser Graffiti
// supports and workerd have it.
const RGI_EMOJI = new RegExp(String.raw`^\p{RGI_Emoji}$`, "v");

const VARIATION_TEXT = "︎";
const VARIATION_EMOJI = "️";

/**
 * The emoji to store for `input`, or `null` when it isn't exactly one emoji. Surrounding space is
 * ignored, and the emoji is stored as Unicode recommends: with the emoji presentation selector
 * where it needs one ("❤" becomes "❤️") and without where it doesn't ("☕️" becomes "☕").
 */
export function normalizeProfileEmoji(input: string): string | null {
  const value = input.trim().normalize("NFC");
  if (
    value.length === 0 ||
    value.length > MAX_LENGTH ||
    value.includes(VARIATION_TEXT) ||
    graphemes(value).length > 1
  ) {
    return null;
  }
  // Pickers and keyboards disagree on the emoji presentation selector: "❤" needs it added to be
  // an emoji, while "☕" is one already and "☕️" with it is a common, harmless extra. Store the
  // form Unicode recommends.
  const candidates = [value, `${value}${VARIATION_EMOJI}`, value.replaceAll(VARIATION_EMOJI, "")];
  return candidates.find((candidate) => RGI_EMOJI.test(candidate)) ?? null;
}

/** How long an emoji stays: until cleared, until the end of today, or until the end of this week. */
export const CLEAR_AFTER = ["never", "today", "week"] as const;
export type ClearAfter = (typeof CLEAR_AFTER)[number];

export const CLEAR_AFTER_LABELS: Record<ClearAfter, string> = {
  never: "Never",
  today: "Today",
  week: "This week",
};

/** The furthest ahead an emoji may be set to clear: a week from Monday morning, plus slack. */
export const MAX_CLEAR_AHEAD_MS = 8 * 24 * 60 * 60 * 1000;

/**
 * When an emoji set at `now` with `choice` clears, in ms since the epoch: the next local midnight
 * for "today", the midnight that ends Sunday for "this week", `null` for "never". Local means the
 * time zone of `now`'s `Date`, the browser's.
 */
export function clearsAtFor(choice: ClearAfter, now: Date): number | null {
  if (choice === "never") {
    return null;
  }
  const end = new Date(now);
  end.setHours(24, 0, 0, 0);
  if (choice === "week") {
    // getDay() is 0 on Sunday; days left after today until the week's last, Sunday.
    end.setDate(end.getDate() + ((7 - now.getDay()) % 7));
  }
  return end.getTime();
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * `clearsAtFor` in the time zone `iana` rather than the browser's, for an admin setting someone
 * else's emoji: "today" ends at midnight where that person is. UTC when their zone is unknown
 * or the runtime can't resolve it.
 */
export function clearsAtIn(choice: ClearAfter, now: number, iana: string | null): number | null {
  if (choice === "never") {
    return null;
  }
  const zone = timeZoneId(iana) ?? "UTC";
  const { date, weekday } = wallClock(now, zone);
  // Days until the midnight that ends today or, for "week", the one that ends their Sunday.
  const days = 1 + (choice === "week" ? (7 - WEEKDAYS.indexOf(weekday)) % 7 : 0);
  // `date` is "YYYY-MM-DD", which `Date.parse` reads as midnight UTC.
  const end = new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
  return instantFor(end, "00:00", zone);
}

/** Which `CLEAR_AFTER` choice a stored `clearsAt` reads as, for showing it back in the editor. */
export function clearAfterOf(clearsAt: number | null, now: Date): ClearAfter {
  if (clearsAt === null) {
    return "never";
  }
  return clearsAt <= (clearsAtFor("today", now) ?? 0) ? "today" : "week";
}

/** What `viewer.setEmoji` takes: an emoji (or `null` to clear it) and when it clears. */
export const profileEmojiInput = z.object({
  emoji: z.string().max(64).nullable(),
  /** Ms since the epoch; `null` to keep it until cleared. */
  clearsAt: z.number().int().positive().nullable(),
});

export type ProfileEmojiInput = z.infer<typeof profileEmojiInput>;

/** Someone's emoji as stored: the emoji and when it clears, ms since the epoch or `null`. */
export const storedProfileEmoji = z.object({
  value: z.string(),
  clearsAt: z.number().nullable(),
  /** A company emoji's id, with `value` its `:name:` when set; renames and deletes follow it. */
  emojiId: z.string().optional(),
});

export type StoredProfileEmoji = z.infer<typeof storedProfileEmoji>;

/**
 * Checks a `viewer.setEmoji` input at `now`: the emoji to store, `null` to clear it, or an error
 * saying what's wrong with it.
 */
export function parseProfileEmoji(
  input: ProfileEmojiInput,
  now: number,
): { ok: true; emoji: StoredProfileEmoji | null } | { ok: false; error: string } {
  if (input.emoji === null) {
    return { ok: true, emoji: null };
  }
  const shortcode = parseShortcode(input.emoji.trim().toLowerCase());
  const value = shortcode ? `:${shortcode}:` : normalizeProfileEmoji(input.emoji);
  if (!value) {
    return { ok: false, error: "Pick a single emoji." };
  }
  if (
    input.clearsAt !== null &&
    (input.clearsAt <= now || input.clearsAt > now + MAX_CLEAR_AHEAD_MS)
  ) {
    return { ok: false, error: "An emoji can clear itself at most a week ahead." };
  }
  return { ok: true, emoji: { value, clearsAt: input.clearsAt } };
}

/**
 * The emoji as others see it at `now`: `null` once it has cleared or if none was set. A company
 * emoji comes back with its id, for the server to look up its image and current name.
 */
export function activeProfileEmoji(
  stored: StoredProfileEmoji | null | undefined,
  now: number,
): { emoji: string; clearsAt: string | null; emojiId?: string } | null {
  if (!stored || (stored.clearsAt !== null && stored.clearsAt <= now)) {
    return null;
  }
  const clearsAt = stored.clearsAt === null ? null : new Date(stored.clearsAt).toISOString();
  if (stored.emojiId) {
    return parseShortcode(stored.value)
      ? { emoji: stored.value, clearsAt, emojiId: stored.emojiId }
      : null;
  }
  // Re-checked on read, so a value stored under looser rules never reaches an avatar.
  const emoji = normalizeProfileEmoji(stored.value);
  return emoji ? { emoji, clearsAt } : null;
}
