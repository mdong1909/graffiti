import { parseWorkdayTimeZone } from "@graffiti/shared/people/timeZone.ts";
import { Group } from "@mantine/core";
import { ClockIcon, MapPinIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { PlaceholderText } from "../loading/Placeholder.tsx";
import { PageFact } from "../PageFact.tsx";
import { IdentityCardLayout } from "./IdentityCardLayout.tsx";
import { OnLeaveBadge } from "./OnLeaveBadge.tsx";
import { PersonAvatar } from "./PersonAvatar.tsx";
import { PersonName } from "./PersonName.tsx";
import { RelationshipBadge } from "./RelationshipBadge.tsx";
import type { PeopleRelationship } from "./RelationshipBadge.tsx";
import { bothUnder, SharedManagerFact } from "./SharedManagerFact.tsx";
import { TeamName } from "./TeamName.tsx";

/** Someone as their card draws them: plain data, from an app's records or a Graffiti card. */
export interface PersonCardPerson {
  username: string;
  name: string;
  /** Their photo's URL, or null for their initials. */
  photo?: string | null | undefined;
  /** The color they picked (`#rrggbb`), which their initials take. */
  color?: string | null | undefined;
  /** Their job title. Inside a `Placeholder`, `undefined` (not known yet) draws a bar. */
  title: string | null | undefined;
  pronouns?: string | null | undefined;
  /** Their team, after the title: its mark and name, linking to its page with its hover card. */
  team?: { slug: string; name: string } | null | undefined;
  relationship?: PeopleRelationship | null | undefined;
  /** The manager they and the reader both report up to, when nothing relates them more closely. */
  sharedManager?: { username: string; name: string; photo?: string | null } | null | undefined;
  onLeave?: boolean | undefined;
  /** Workday's time zone ("GMT-06:00 Central Time (Chicago)") or an IANA zone. */
  timeZone?: string | null | undefined;
  /** Workday's location ("United States, Austin office"). */
  location?: string | null | undefined;
}

/**
 * Someone's card, drawn from what's passed and reading nothing: their photo, name, `~username`
 * and pronouns, how they relate to the reader, their title and team, and where they are, laid out
 * as a team's card is (`IdentityCardLayout`). A hover card shows it, and so does a reference
 * standing alone on its line. An app with live parts (their online dot, a calendar) passes them in
 * as slots; without them the card draws its own avatar and facts from `person`.
 *
 * ```tsx
 * <PersonCardBody person={{ username: "ana", name: "Ana", title: "Engineer" }} href="/~ana" />
 * ```
 */
export function PersonCardBody({
  person,
  href,
  avatar,
  handle,
  team,
  facts,
  footer,
}: {
  person: PersonCardPerson;
  /** Where their name links; plain for someone with no page, like someone who's left. */
  href?: string | null | undefined;
  /** In place of their photo, at 48px; `null` draws none. */
  avatar?: ReactNode;
  /** More after their handle and pronouns, each its own element: an emoji, when they were online. */
  handle?: ReactNode;
  /** In place of their team's name. */
  team?: ReactNode;
  /** In place of the location and time zone lines, one `PageFact` each; `null` draws none. */
  facts?: ReactNode;
  /** A line along the bottom, like when an agent read them. */
  footer?: ReactNode;
}) {
  const teamName =
    team ??
    (person.team && <TeamName team={{ id: person.team.slug, name: person.team.name }} mark />);
  const showTitle = person.title || teamName || person.title === undefined;
  return (
    <IdentityCardLayout
      mark={
        avatar === undefined ? (
          <PersonAvatar
            person={{
              id: person.username,
              handle: person.username,
              name: person.name,
              photo: person.photo,
              color: person.color,
            }}
            size={48}
            presence={false}
            linked={false}
            style={{ flexShrink: 0 }}
          />
        ) : (
          avatar
        )
      }
      name={person.name}
      href={href}
      handle={
        <>
          {/* Each part apart; a part with nothing to say draws nothing. */}
          <span>~{person.username}</span>
          {person.pronouns && <span>{person.pronouns}</span>}
          {handle}
          {person.relationship && person.relationship.kind !== "self" && (
            <RelationshipBadge relationship={person.relationship} size="xs" />
          )}
          {person.onLeave && <OnLeaveBadge size="xs" />}
        </>
      }
      facts={facts === undefined ? <PersonCardFacts person={person} /> : facts}
      footer={footer}
    >
      {showTitle && (
        // Short of room, the team moves onto the next line whole rather than breaking up its name.
        <Group gap="4px 10px" align="baseline" fz="sm" lh={1.3}>
          {person.title === undefined && !teamName ? (
            <PlaceholderText width={140} />
          ) : (
            person.title && <span>{person.title}</span>
          )}
          {teamName}
        </Group>
      )}
    </IdentityCardLayout>
  );
}

/** The manager they share with the reader, their location and time zone, a fact each, or nothing. */
function PersonCardFacts({ person }: { person: PersonCardPerson }) {
  const zone = person.timeZone ? parseWorkdayTimeZone(person.timeZone) : null;
  const { sharedManager } = person;
  if (!zone && !person.location && !sharedManager) {
    return null;
  }
  return (
    <>
      {sharedManager && (
        <SharedManagerFact name={sharedManager.name}>
          <PersonName
            before={bothUnder()}
            person={{
              id: sharedManager.username,
              handle: sharedManager.username,
              name: sharedManager.name,
              photo: sharedManager.photo,
            }}
          />
        </SharedManagerFact>
      )}
      {person.location && <PageFact icon={MapPinIcon}>{person.location}</PageFact>}
      {zone && <PageFact icon={ClockIcon}>{zone.name}</PageFact>}
    </>
  );
}
