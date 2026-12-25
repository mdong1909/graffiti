/**
 * What a corner badge is: a status dot, a logo, which needs more room to stay legible, or what a
 * change does to the thing (a plus, a pencil, a minus), which is what's read first.
 */
export type AvatarBadgeKind = "dot" | "logo" | "change";

/** Each kind's size over its avatar's, and the range it stays in. */
const BADGE_SIZES = {
  dot: { ratio: 0.2, min: 6, max: 12 },
  logo: { ratio: 0.36, min: 6, max: 20 },
  change: { ratio: 0.4, min: 11, max: 16 },
} as const satisfies Record<AvatarBadgeKind, { ratio: number; min: number; max: number }>;

/**
 * How big a corner badge is on an avatar `avatar` pixels wide. A dot is about a fifth of it, 6px
 * at the least so it stays legible on small avatars, and 12px at most; a logo is about a third,
 * from 6px to 20px; a change's mark is two fifths, from 11px to 16px.
 */
export function avatarBadgeSize(avatar: number, kind: AvatarBadgeKind): number {
  const { ratio, min, max } = BADGE_SIZES[kind];
  return Math.min(max, Math.max(min, Math.round(avatar * ratio)));
}
