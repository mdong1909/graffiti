import { parseIconCode } from "./icon-code.ts";

/**
 * What a team's mark shows in place of its initials, as its `iconVersion` carries it: an
 * uploaded image's version, or `icon:<pick>` for an icon or emoji picked from the emoji picker
 * (`icon:brand-jira-yellow`, `icon:🚀`). Either changes whenever the icon does, so the one
 * field travels everywhere a team's mark is drawn (search results, bookmarks, the tab's icon)
 * and each place draws whichever it is.
 */
export type TeamIcon = { kind: "upload"; version: string } | { kind: "picked"; pick: string };

const PICKED = "icon:";
// `v` reads emoji that take several code points (skin tones, ZWJ sequences, flags) as one.
// Built from a string, since TypeScript's target doesn't know the flag; every runtime does.
const ONE_EMOJI = new RegExp(String.raw`^\p{RGI_Emoji}$`, "v");

/** Whether a team can show `pick`: an icon's code without its colons, or one emoji. */
export function isTeamIconPick(pick: string): boolean {
  return pick.length <= 80 && (parseIconCode(pick) !== null || ONE_EMOJI.test(pick));
}

/** The `iconVersion` for an upload's version or what was picked; null for initials. */
export function teamIconVersionOf(upload: string | null, picked: string | null | undefined) {
  return upload ?? (picked ? `${PICKED}${picked}` : null);
}

/** What `iconVersion` says the team's icon is, or null when it shows its initials. */
export function parseTeamIcon(iconVersion: string | null | undefined): TeamIcon | null {
  if (!iconVersion) {
    return null;
  }
  if (!iconVersion.startsWith(PICKED)) {
    return { kind: "upload", version: iconVersion };
  }
  const pick = iconVersion.slice(PICKED.length);
  return isTeamIconPick(pick) ? { kind: "picked", pick } : null;
}
