import { dayNumber, weekdayLabel } from "@graffiti/shared/time/time.ts";
import type { Clock } from "@graffiti/shared/time/time.ts";

/**
 * Where the emoji someone set on their profile sits on their avatar, and when it shows. Plain
 * functions behind `AvatarEmoji`.
 */

/**
 * The emoji as fate's `Person.emoji` gives it. A company emoji is its `:name:` with its image,
 * and an animated one's first frame for people who ask for less motion.
 */
export type ProfileEmoji = {
  emoji: string;
  clearsAt: string | null;
  src?: string | null;
  stillSrc?: string | null;
};

/** Avatars narrower than this (inline mentions) show no emoji: it would cover half the face. */
export const MIN_EMOJI_AVATAR = 20;

export type AvatarEmojiMetrics = {
  /** The emoji's width and height. */
  size: number;
  /** How far in from the avatar's top-right corner the emoji's center sits. */
  offset: number;
  /** The radius of the notch cut out of the avatar around the emoji. */
  notch: number;
};

/**
 * The emoji's size and place on an avatar `avatarSize` pixels wide: 40% of it, between 10 and
 * 30px, centered on the rounded corner's edge, in a notch with a gap around it like the presence
 * dot's. `null` below `MIN_EMOJI_AVATAR`.
 */
export function avatarEmojiMetrics(avatarSize: number): AvatarEmojiMetrics | null {
  if (avatarSize < MIN_EMOJI_AVATAR) {
    return null;
  }
  const size = Math.max(10, Math.min(30, Math.round(avatarSize * 0.4)));
  const gap = Math.max(1.5, Math.round(size * 0.12 * 2) / 2);
  return { size, offset: Math.round(avatarSize * 0.08), notch: size / 2 + gap };
}

/** Milliseconds until the emoji clears, `null` when it never does; 0 or less once it has. */
export function msUntilCleared(emoji: ProfileEmoji, now: number): number | null {
  return emoji.clearsAt === null ? null : Date.parse(emoji.clearsAt) - now;
}

/**
 * When a profile emoji clears, for a company emoji's card: "Clears tonight" or "Clears after
 * Sunday", by the reader's clock.
 */
export function emojiClearsLabel(clearsAt: string, now: number, clock: Clock): string {
  // Clearing at midnight means it's gone by the next day, so it's named by the day before.
  const lastShown = Date.parse(clearsAt) - 1;
  if (dayNumber(lastShown, clock.timeZone) <= dayNumber(now, clock.timeZone)) {
    return "Clears tonight";
  }
  return `Clears after ${weekdayLabel(lastShown, clock, "long")}`;
}
