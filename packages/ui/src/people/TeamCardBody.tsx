import { listText, numberFormats } from "@graffiti/shared/format/format.js";
import type { TeamPlace } from "@graffiti/shared/people/teamPlace.ts";
import { Divider, Text } from "@mantine/core";
import { BuildingsIcon, UsersThreeIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { PlaceholderText, usePlaceholder } from "../loading/Placeholder.tsx";
import { PageFact } from "../PageFact.tsx";
import { useTimeClock } from "../TimeProvider.tsx";
import { IdentityCardLayout } from "./IdentityCardLayout.tsx";
import { PersonName } from "./PersonName.tsx";
import { RelationshipBadge } from "./RelationshipBadge.tsx";
import type { PeopleRelationship } from "./RelationshipBadge.tsx";
import { TeamMark } from "./TeamMark.tsx";
import { TeamName } from "./TeamName.tsx";
import { TeamPlaceLine } from "./TeamPlaceLine.tsx";

/**
 * A team as its card draws it: plain data, from an app's records or a Graffiti card. Leave out
 * `memberCount` while only its name is known, and the card draws its header, and any `facts` it's given.
 * Inside a `Placeholder` it's as tall as the loaded card: two lines of what it's about, its size, and
 * `parent` and `place` where they're passed as `undefined`, as an app whose card shows them does.
 */
export interface TeamCardTeam {
  slug: string;
  name: string;
  /** Its uploaded icon's URL; its initials without one. */
  photo?: string | null | undefined;
  /** Its color (`#rrggbb`), which its mark is tinted with. */
  color?: string | null | undefined;
  /**
   * What kind of group it is: "Team", "Department". A team's card doesn't say; another kind's
   * names it with what it's part of: "Department in Engineering".
   */
  kindLabel?: string | null | undefined;
  memberCount?: number | undefined;
  childCount?: number | undefined;
  /** Where it is, from its members' places (`teamPlace`), under a divider of its own. */
  place?: TeamPlace | null | undefined;
  /** What it's about. */
  about?: string | null | undefined;
  relationship?: PeopleRelationship | null | undefined;
  /** What it's part of: its mark and name, linking to its page with its hover card. */
  parent?: { slug: string; name: string } | null | undefined;
  /** Who leads it, named under its name where the app's `IdentityProvider` links people. */
  lead?: { username: string; name: string; photo?: string | null | undefined } | null | undefined;
}

/**
 * A team's card, drawn from what's passed and reading nothing: its mark and name, with its `+slug`
 * and lead under it (as a team's row names its lead), how it relates to the reader, what it's
 * about, then its size and what it's part of as facts, and where it is, laid out as a person's card is
 * (`IdentityCardLayout`). A hover card shows it, and so does a reference standing alone on its
 * line. An app passes its own `mark`, `parent`, `lead` or `members` (its people's faces before the
 * count) where it draws them from live records, and more `facts` after its own, like the projects
 * it owns.
 *
 * ```tsx
 * <TeamCardBody team={{ slug: "vite", name: "Vite", memberCount: 9 }} href="/+vite" />
 * ```
 */
export function TeamCardBody({
  team,
  href,
  mark,
  parent,
  facts,
  lead,
  members,
}: {
  team: TeamCardTeam;
  /** Where its name links. */
  href?: string | null | undefined;
  /** In place of its mark, at 48px. */
  mark?: ReactNode;
  /** In place of its parent's name. */
  parent?: ReactNode;
  /** More facts after its size and parent, one `PageFact` each. */
  facts?: ReactNode;
  /** In place of its lead's name, like a `PersonName` read from the app's own records. */
  lead?: ReactNode;
  /** In place of its size's words, like its people's faces before how many there are. */
  members?: ReactNode;
}) {
  const numbers = numberFormats(useTimeClock().region);
  const known = team.memberCount !== undefined;
  const loading = usePlaceholder() && !known;
  const parentName =
    parent ??
    (team.parent && <TeamName team={{ id: team.parent.slug, name: team.parent.name }} mark />);
  // A team's mark and `+slug` already say it's a team, and "Your department" what kind it is, so
  // the kind is named only for another kind, in a sentence with what it's part of.
  const kind = team.kindLabel !== "Team" && !team.relationship ? team.kindLabel : null;
  const memberCount = team.memberCount ?? 0;
  const childCount = team.childCount ?? 0;
  const size = members !== undefined || memberCount > 0 || childCount > 0;
  return (
    <IdentityCardLayout
      mark={
        mark ?? (
          <TeamMark
            team={{ id: team.slug, name: team.name, photo: team.photo, color: team.color }}
            size={48}
          />
        )
      }
      name={team.name}
      href={href}
      handle={
        <>
          <span>+{team.slug}</span>
          {known &&
            (lead ??
              (team.lead && (
                <PersonName
                  person={{
                    id: team.lead.username,
                    handle: team.lead.username,
                    name: team.lead.name,
                    photo: team.lead.photo,
                  }}
                  size="xs"
                  c="dimmed"
                  fw={400}
                />
              )))}
          {known && team.relationship && (
            <RelationshipBadge relationship={team.relationship} size="xs" />
          )}
        </>
      }
      facts={
        loading || (known && (size || parentName)) || facts ? (
          <>
            {loading && (
              <PageFact icon={UsersThreeIcon}>
                <PlaceholderText width={90} />
              </PageFact>
            )}
            {loading && "parent" in team && (
              <PageFact icon={BuildingsIcon}>
                <PlaceholderText width={130} />
              </PageFact>
            )}
            {known && size && (
              <PageFact icon={UsersThreeIcon}>
                {members ??
                  listText([
                    ...(memberCount > 0 ? [numbers.count(memberCount, "member")] : []),
                    ...(childCount > 0 ? [numbers.count(childCount, "team")] : []),
                  ])}
              </PageFact>
            )}
            {known && parentName && (
              <PageFact icon={BuildingsIcon}>
                {kind ? (
                  <>
                    {kind} in {parentName}
                  </>
                ) : (
                  <>Part of {parentName}</>
                )}
              </PageFact>
            )}
            {facts}
          </>
        ) : null
      }
      footer={
        (known && team.place) || (loading && "place" in team) ? (
          <>
            <Divider />
            <TeamPlaceLine place={team.place ?? undefined} />
          </>
        ) : null
      }
    >
      {known
        ? team.about && (
            <Text size="sm" lineClamp={3}>
              {team.about}
            </Text>
          )
        : loading && (
            <Text size="sm">
              <PlaceholderText width="100%" />
              <PlaceholderText width="70%" />
            </Text>
          )}
    </IdentityCardLayout>
  );
}
