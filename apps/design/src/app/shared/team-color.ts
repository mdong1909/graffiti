import { hslToHex, profileColorSchema } from "./profile-color.ts";

/**
 * A team's color: it tints the top of its page and its initials when it has no icon. People on
 * the team (or an admin) pick it in Edit team, stored as `#rrggbb` like a profile color
 * (`src/server/team-profile.ts`); until then it's a default from the team's slug. Plain data and
 * pure functions, for browser and worker.
 */

/** A stable hue for a team, so the same team always gets the same tint. */
export function teamHue(key: string): number {
  let hash = 0;
  for (const char of key) {
    hash = (hash * 31 + char.charCodeAt(0)) % 360;
  }
  return hash;
}

/** The color a team has until someone picks one: its slug's hue, the same every time. */
export function defaultTeamColor(slug: string): string {
  return hslToHex(teamHue(slug), 0.65, 0.48);
}

/** The stored color when there is a valid one, otherwise the default for `slug`. */
export function teamColor(stored: unknown, slug: string): string {
  const parsed = profileColorSchema.safeParse(stored);
  return parsed.success ? parsed.data : defaultTeamColor(slug);
}
