/**
 * Who may change which parts of someone's profile. The server works out how the viewer relates
 * to the person (the `person` resource in `src/server/fate/policy.ts`, built from this table);
 * this table turns that into the parts they may touch. The Edit profile mode shows only those parts as
 * editable, and every mutation checks the same table, so what the page offers and what the
 * server accepts can't drift apart.
 */

/** How the viewer may edit this profile: as its owner, an admin, or their manager or skip-level. */
export type ProfileEditor = "self" | "admin" | "manager" | "skip-manager";

export type ProfileEditPart = "photo" | "emoji" | "color" | "accounts" | "tenure";

export type ProfileEditAccess = { as: ProfileEditor | null } & Record<ProfileEditPart, boolean>;

/**
 * - Your own profile: your photo, emoji, color, and accounts. Never your tenure start, which is
 *   a fact others correct.
 * - Someone else's, as an admin: removing an uploaded photo, their emoji, and their tenure start.
 *   Their color and accounts stay theirs.
 * - As their manager or skip-level manager: removing an uploaded photo and their emoji.
 *
 * Edits of someone else's profile are recorded and they're told who made them.
 */
export const PROFILE_EDIT_PARTS: Record<ProfileEditor, ReadonlyArray<ProfileEditPart>> = {
  self: ["photo", "emoji", "color", "accounts"],
  admin: ["photo", "emoji", "tenure"],
  manager: ["photo", "emoji"],
  "skip-manager": ["photo", "emoji"],
};

export const NO_PROFILE_EDIT: ProfileEditAccess = {
  as: null,
  photo: false,
  emoji: false,
  color: false,
  accounts: false,
  tenure: false,
};

/** What `as` may change; nothing for `null`. */
export function profileEditAccess(as: ProfileEditor | null): ProfileEditAccess {
  if (!as) {
    return NO_PROFILE_EDIT;
  }
  const parts = PROFILE_EDIT_PARTS[as];
  return {
    as,
    photo: parts.includes("photo"),
    emoji: parts.includes("emoji"),
    color: parts.includes("color"),
    accounts: parts.includes("accounts"),
    tenure: parts.includes("tenure"),
  };
}
