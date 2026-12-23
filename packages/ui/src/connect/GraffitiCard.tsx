import type {
  GraffitiCardPerson,
  GraffitiMergeRequestCard,
  GraffitiReferenceCard,
  GraffitiServiceCard,
  GraffitiTicketCard,
  GraffitiWikiCard,
} from "@graffiti/shared/connect/cards.ts";
import { linkAttributes } from "@graffiti/shared/links.ts";
import { Anchor, Group, Stack, Text } from "@mantine/core";
import { Link } from "@void/react";
import type { ReactNode } from "react";

import { Badge } from "../Badge.tsx";
import { firstName } from "../people/identity.tsx";
import { PersonAvatar } from "../people/PersonAvatar.tsx";
import { PersonCardBody } from "../people/PersonCardBody.tsx";
import { TeamCardBody } from "../people/TeamCardBody.tsx";
import { TeamName } from "../people/TeamName.tsx";
import { ReferenceCard } from "../ReferenceCard.tsx";
import { RelativeTime } from "../RelativeTime.tsx";
import { RowSummary } from "../RowSummary.tsx";
import { graffitiCardLook } from "./cardLooks.ts";

/**
 * A Graffiti card, drawn as Graffiti draws the thing, from the card alone: it reads and fetches
 * nothing. A person or a team draws as their card in `@graffiti/ui/people`; a service, a wiki page, a
 * ticket or a merge request as a `ReferenceCard` with its kind's mark (`cardLooks.ts`). Put it in
 * a `ReferenceHoverCard` for a reference in a sentence, or a `ReferenceEmbed` on a line of its own.
 *
 * ```tsx
 * const card = graffitiCard(step.cards, "ticket", "VITE-4821");
 * {card && <GraffitiCard card={card} />}
 * ```
 */
export function GraffitiCard({ card }: { card: GraffitiReferenceCard }) {
  const read = card.readAt !== undefined && (
    <RelativeTime key="read" at={card.readAt} verb="Read" sentence />
  );
  switch (card.kind) {
    case "person":
      return (
        <PersonCardBody
          person={{
            username: card.id,
            name: card.title,
            photo: card.photo,
            title: card.summary,
            pronouns: card.pronouns,
            team: card.team && { slug: card.team.slug, name: card.team.name },
            relationship: card.relationship,
            onLeave: card.state === "on-leave",
            timeZone: card.timeZone,
            location: card.location,
          }}
          href={card.url}
          footer={read && <ReadNote>{read}</ReadNote>}
        />
      );
    case "team":
      return (
        <Stack gap="sm">
          <TeamCardBody
            team={{
              slug: card.id,
              name: card.title,
              photo: card.photo,
              color: card.color,
              kindLabel: card.kindLabel,
              memberCount: card.memberCount,
              childCount: card.childCount,
              about: card.summary,
              relationship: card.relationship,
              parent: card.parent && { slug: card.parent.slug, name: card.parent.name },
              lead: card.lead && {
                username: card.lead.person.username,
                name: card.lead.person.name,
                photo: card.lead.person.photo,
              },
            }}
            href={card.url}
          />
          {read && <ReadNote>{read}</ReadNote>}
        </Stack>
      );
    default:
      return <ThingCard card={card} read={read} />;
  }
}

/** When a person's or team's card was read, under it. */
function ReadNote({ children }: { children: ReactNode }) {
  return (
    <Text size="xs" c="dimmed">
      {children}
    </Text>
  );
}

/** A service, wiki page, ticket or merge request, as a `ReferenceCard`. */
function ThingCard({
  card,
  read,
}: {
  card: GraffitiServiceCard | GraffitiWikiCard | GraffitiTicketCard | GraffitiMergeRequestCard;
  read: ReactNode;
}) {
  const look = graffitiCardLook(card);
  const LookIcon = look.icon;
  return (
    <ReferenceCard
      mark={<LookIcon size={20} weight="bold" />}
      markColor={look.color}
      title={<TitleLink href={card.url}>{card.title}</TitleLink>}
      subtitle={subtitle(card, look.label)}
      summary={card.summary ?? undefined}
      facts={[
        card.kind === "ticket" && card.assignee && (
          <CardPerson key="assignee" person={card.assignee} />
        ),
        card.kind === "ticket" && card.priority && `${card.priority} priority`,
        ...card.facts,
        read,
      ]}
    />
  );
}

/** What's under a card's title: its id and state, who owns it, or what it is and where. */
function subtitle(
  card: GraffitiServiceCard | GraffitiWikiCard | GraffitiTicketCard | GraffitiMergeRequestCard,
  label: string,
): ReactNode {
  switch (card.kind) {
    case "service":
      return (
        <Group component="span" gap={8} wrap="nowrap">
          {card.owner ? (
            <TeamName
              team={{
                id: card.owner.slug,
                name: card.owner.name,
                photo: card.owner.photo,
                color: card.owner.color,
              }}
              mark
              size="xs"
            />
          ) : (
            <span>{label}</span>
          )}
          {card.state && <Badge size="xs">{card.state}</Badge>}
        </Group>
      );
    case "wiki":
      return card.space ? `${label} in ${card.space}` : label;
    case "ticket":
      return (
        <RowSummary id={card.id} text={card.source === "jira" ? (card.state ?? label) : label} />
      );
    case "mergeRequest":
      return <RowSummary id={card.id} text={label} />;
  }
}

/** A card's title, linking where the card opens: in the app for a path, out for a URL. */
function TitleLink({ href, children }: { href: string; children: ReactNode }) {
  return href.startsWith("/") ? (
    <Anchor component={Link} href={href} inherit c="inherit">
      {children}
    </Anchor>
  ) : (
    <Anchor href={href} {...linkAttributes(href)} inherit c="inherit">
      {children}
    </Anchor>
  );
}

/** Someone a card names, as a face and their first name. */
function CardPerson({ person }: { person: GraffitiCardPerson }) {
  return (
    <Group gap={6} wrap="nowrap" component="span" display="inline-flex">
      <PersonAvatar
        person={{
          id: person.username,
          handle: person.username,
          name: person.name,
          photo: person.photo,
        }}
        size={16}
        presence={false}
        linked={false}
      />
      <span title={person.name}>{firstName(person.name)}</span>
    </Group>
  );
}
