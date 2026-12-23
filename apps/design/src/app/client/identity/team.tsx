import { teamInitials } from "@graffiti/ui/people/identity";
import type { IdentityTeam } from "@graffiti/ui/people/identity";
import { Text } from "@mantine/core";
import type { ViewRef } from "react-fate";

import { parseIconCode } from "../../shared/icon-code.ts";
import { defaultTeamColor } from "../../shared/team-color.ts";
import { parseTeamIcon } from "../../shared/team-icon.ts";
import { PickedIcon } from "../icons/PickedIcon.tsx";

/**
 * The shared way Graffiti shows a team, one component per file beside this one: `TeamMark` for
 * its icon (with its lead's avatar on the corner when given one), `TeamName` for an inline name,
 * `TeamRow` for a team in a list (its mark, name, and lead), and `TeamHoverCard` around any of
 * them; the homepage's tiles draw a team the same way (`TeamTile`). Names and
 * rows link to the team page (`/+slug`) and open the hover card, which finds what fate already
 * has for the team by slug, so nobody passes it anything. `TeamMark` also draws from plain
 * `TeamLike` data, for teams that aren't fate records, like search results.
 */

export { teamInitials };

export type TeamRef = ViewRef<"Team">;

/** A team from plain data, enough to draw its mark. */
export interface TeamLike {
  name: string;
  slug?: string | null | undefined;
  /**
   * Set when someone on the team uploaded an icon or picked one (`src/shared/team-icon.ts`);
   * otherwise its initials show.
   */
  iconVersion?: string | null | undefined;
  /** The team's color (`src/shared/team-color.ts`); its default from the slug when missing. */
  color?: string | null | undefined;
  /** Fate data isn't plain: pass it as a ref, so the component reads its own view. */
  __typename?: never;
}

/** Whether a component was handed a fate ref rather than plain data. */
export function isTeamRef(team: TeamRef | TeamLike): team is TeamRef {
  return typeof team.__typename === "string";
}

export function teamHref(slug: string) {
  return `/+${slug}` as const;
}

/** The team's uploaded icon's URL; null when it shows initials or an icon it picked. */
export function teamIconSrc(team: TeamLike): string | null {
  const icon = parseTeamIcon(team.iconVersion);
  return icon?.kind === "upload" && team.slug
    ? `/api/teams/${encodeURIComponent(team.slug)}/icon?v=${encodeURIComponent(icon.version)}`
    : null;
}

/**
 * Whether a team's tile shows its lead (the badge on its mark and their name under it), or
 * leaves them out because they're already shown right beside it: on their own profile, in the
 * reporting line next to it, or in the leads of the team page it sits on.
 */
export function showsTeamLead(
  leadId: string | null | undefined,
  shownPeople: ReadonlyArray<string> = [],
): boolean {
  return typeof leadId === "string" && !shownPeople.includes(leadId);
}

/**
 * What `@graffiti/ui/people`'s marks and names draw for a team: its slug, name, uploaded icon or the
 * icon or emoji it picked, and its color (the slug's until someone picks one).
 */
export function identityTeam(team: TeamLike & { slug: string }): IdentityTeam {
  const icon = parseTeamIcon(team.iconVersion);
  const picked = icon?.kind === "picked" ? icon.pick : null;
  const code = picked ? parseIconCode(picked) : null;
  return {
    id: team.slug,
    name: team.name,
    photo: teamIconSrc(team),
    color: team.color ?? defaultTeamColor(team.slug),
    ...(picked && {
      icon: (pixels: number) =>
        code ? (
          <PickedIcon code={picked} size={pixels} style={{ color: undefined }} />
        ) : (
          <Text span fz={pixels} lh={1}>
            {picked}
          </Text>
        ),
      // An icon that names a color of its own is drawn in it, from the palette tools use.
      iconColor: code?.color ?? null,
    }),
  };
}
