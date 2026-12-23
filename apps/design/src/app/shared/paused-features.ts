/**
 * Writes admins can pause without a deploy (`features.paused` in admin settings): each mutation
 * a feature covers checks it first (`refuseIfPaused`) and refuses with what's paused and why.
 */
export const PAUSABLE_FEATURES = ["emoji.upload", "emoji.report", "profile.photo"] as const;
export type PausableFeature = (typeof PAUSABLE_FEATURES)[number];

/** What a paused feature's refusal calls it, as the subject of a sentence. */
const PAUSED_SUBJECT = {
  "emoji.upload": "Adding emoji",
  "emoji.report": "Reporting emoji",
  "profile.photo": "Uploading profile photos",
} as const satisfies Record<PausableFeature, string>;

/**
 * The refusal for a paused feature: what's paused, by whom, and the reason they gave, so the
 * person stopped knows why and who to ask.
 */
export function pausedMessage(
  feature: PausableFeature,
  pausedBy: { email: string; note: string | null } | null,
): string {
  const subject = PAUSED_SUBJECT[feature];
  if (!pausedBy) {
    return `${subject} is paused. Try again later.`;
  }
  const note = pausedBy.note?.trim();
  return note
    ? `${subject} is paused by ${pausedBy.email}: ${note}`
    : `${subject} is paused by ${pausedBy.email}. Try again later.`;
}
