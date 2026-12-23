import { usePartRetry } from "@graffiti/client/errors/usePartRetry.ts";
import type {
  GraffitiCards,
  GraffitiMergeRequestCard,
  GraffitiPersonCard,
  GraffitiServiceCard,
  GraffitiTeamCard,
  GraffitiTicketCard,
  GraffitiWikiCard,
} from "@graffiti/shared/connect/cards.ts";
import { DEMO_PEOPLE } from "@graffiti/shared/demo/people.ts";
import { withoutRemoteContent } from "@graffiti/shared/markdown/markdownLinks.ts";
import { GraffitiCardsProvider, graffitiCardIslands } from "@graffiti/ui/connect/cardIslands";
import { GraffitiCard } from "@graffiti/ui/connect/GraffitiCard";
import { InlineReference } from "@graffiti/ui/InlineReference";
import { wordsIslands } from "@graffiti/ui/markdown/islands";
import { Markdown } from "@graffiti/ui/markdown/Markdown";
import { PageFact } from "@graffiti/ui/PageFact";
import { EmailFact } from "@graffiti/ui/people/EmailFact";
import { PersonAvatar } from "@graffiti/ui/people/PersonAvatar";
import { PersonCardBody } from "@graffiti/ui/people/PersonCardBody";
import { TeamCardBody } from "@graffiti/ui/people/TeamCardBody";
import { ReferenceEmbed } from "@graffiti/ui/ReferenceEmbed";
import { ReferenceHoverCard } from "@graffiti/ui/ReferenceHoverCard";
import { UnreachableFact } from "@graffiti/ui/UnreachableFact";
import { Avatar, Box, Group, SimpleGrid, Stack, Text } from "@mantine/core";
import { KanbanIcon, UsersThreeIcon } from "@phosphor-icons/react";

import { CONCEPTS } from "../../app/client/concepts.ts";
import { Entry, SectionHeader, Variant } from "../Reference.tsx";

const ORIGIN = "https://graffiti.example.com";
// A fixed time, so the server's render and the browser's agree.
const READ_AT = Date.parse("2026-12-17T17:19:00Z");

const NAMEY = {
  username: "namey",
  name: "Namey McFakerson",
  photo: null,
  url: `${ORIGIN}/~namey`,
};
const WIDGETS = {
  slug: "widgets",
  name: "Widgets",
  photo: null,
  // No color, so its mark takes the neutral tint: a team color is `#rrggbb` data.
  color: null,
  url: `${ORIGIN}/+widgets`,
};

const PERSON: GraffitiPersonCard = {
  kind: "person",
  id: "namey",
  title: "Namey McFakerson",
  summary: "Senior Engineer",
  facts: [],
  url: NAMEY.url,
  readAt: READ_AT,
  state: null,
  photo: null,
  pronouns: "they/them",
  team: WIDGETS,
  relationship: null,
  timeZone: "GMT-06:00 Central Time (Chicago)",
  location: "United States, Austin office",
};

/** The team's people, from the demo's, who have photos. */
const WIDGETS_PEOPLE = DEMO_PEOPLE.filter((person) =>
  ["sample-blue", "caseycorp", "thealexample"].includes(person.id),
);

const TEAM: GraffitiTeamCard = {
  kind: "team",
  id: "widgets",
  title: "Widgets",
  summary: "Builds the widgets every product page draws, and the service that serves them.",
  facts: [],
  url: WIDGETS.url,
  readAt: READ_AT,
  state: null,
  photo: null,
  color: WIDGETS.color,
  kindLabel: "Team",
  memberCount: 9,
  childCount: 0,
  relationship: null,
  parent: { ...WIDGETS, slug: "engineering", name: "Engineering", url: `${ORIGIN}/+engineering` },
  lead: { person: NAMEY, role: "Engineering manager" },
};

const SERVICE: GraffitiServiceCard = {
  kind: "service",
  id: "widget-registry",
  title: "widget-registry",
  summary: "Serves the widget registry to the dev server and the build.",
  facts: [],
  url: `${ORIGIN}/services/widget-registry`,
  readAt: READ_AT,
  state: null,
  owner: WIDGETS,
};

const WIKI: GraffitiWikiCard = {
  kind: "wiki",
  id: "pages/12/",
  title: "Release process for Widgets 8",
  summary: null,
  facts: [],
  url: `${ORIGIN}/wiki/pages/12`,
  readAt: READ_AT,
  state: null,
  source: "confluence",
  space: "Engineering",
};

const TICKET: GraffitiTicketCard = {
  kind: "ticket",
  id: "WID-4821",
  title: "Dev server drops updates after a config reload",
  summary: "After the config changes, the next edits reach the browser only after a full reload.",
  facts: [],
  url: `${ORIGIN}/tickets/WID-4821`,
  readAt: READ_AT,
  state: "In progress",
  done: false,
  source: "jira",
  priority: "Blocker",
  assignee: NAMEY,
};

const MERGE_REQUEST: GraffitiMergeRequestCard = {
  kind: "mergeRequest",
  id: "example/widgets#1234",
  title: "Retry flaky tests before paging",
  summary: null,
  facts: ["by namey"],
  url: "https://example.com/example/widgets/pull/1234",
  state: "merged",
  source: "github",
};

const CARDS: GraffitiCards = {
  person: { namey: PERSON },
  team: { widgets: TEAM },
  wiki: { [WIKI.id]: WIKI },
  mergeRequest: { [MERGE_REQUEST.id]: MERGE_REQUEST },
};

const ISLANDS = wordsIslands(graffitiCardIslands({ origin: ORIGIN }));

const ANSWER = [
  'A release needs sign-off from :person[Namey]{username="namey"} and the :team[Widgets]{slug="widgets"} team.',
  'The steps are on :wiki[Release process]{ref="pages/12/" href="/wiki/pages/12"}, and :github[example/widgets#1234]{ref="example/widgets#1234"} fixed the last flaky test.',
  "",
  'Nothing came back for :person[Someone]{username="someone"}, so it draws as written.',
].join("\n");

export function GraffitiCardsSection() {
  return (
    <Stack gap={48}>
      <SectionHeader
        title="Graffiti cards"
        description="Graffiti’s reference cards, drawn from data and reading nothing, so Graffiti’s hover cards and another app’s copy of a Graffiti answer show the same card."
      />

      <Entry
        name="PersonCardBody"
        from="@graffiti/ui/people/PersonCardBody"
        purpose="Someone’s card: their photo, name, handle and pronouns, how they relate to the reader, their title and team (its mark and name, with its hover card), and where they are. Graffiti’s PersonCard reads fate and passes its live parts (their online dot, their emoji, their calendar) as slots; drawn from a card alone, it shows their location and time zone."
        props={[
          ["person", "what the card says, with title undefined for a placeholder bar"],
          ["href", "where their name links; null for someone with no page"],
          ["avatar, handle, team, facts", "an app’s own live parts, instead of the plain ones"],
          ["footer", "a line along the bottom, like when an agent read them"],
        ]}
        insteadOf="a person card of an app’s own"
      >
        <Variant label="From plain data">
          <Box maw={360}>
            <PersonCardBody
              person={{
                username: "namey",
                name: "Namey McFakerson",
                title: "Senior Engineer",
                pronouns: "they/them",
                team: { slug: "widgets", name: "Widgets" },
                timeZone: "GMT-06:00 Central Time (Chicago)",
                location: "United States, Austin office",
              }}
              href="#namey"
            />
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="TeamCardBody"
        from="@graffiti/ui/people/TeamCardBody"
        purpose="A team’s card: its mark and name, with its handle, kind and lead under it, what it’s about, then its size and what it’s part of as facts. Leave out memberCount while only its name is known, and it draws the header alone."
        props={[
          ["team", "what the card says"],
          ["mark, parent, lead", "an app’s own live parts, instead of the plain ones"],
          ["members", "instead of its size’s words, like its people’s faces before the count"],
          [
            "facts",
            "more facts after its size and parent, one PageFact each: the projects it owns",
          ],
        ]}
        insteadOf="a team card of an app’s own"
      >
        <Variant label="From plain data">
          <Box maw={360}>
            <TeamCardBody
              team={{
                slug: "widgets",
                name: "Widgets",
                kindLabel: "Team",
                memberCount: 9,
                childCount: 0,
                about: TEAM.summary,
                parent: { slug: "engineering", name: "Engineering" },
                lead: { username: "namey", name: "Namey McFakerson" },
              }}
              href="#widgets"
            />
          </Box>
        </Variant>
        <Variant label="With its people’s faces and its projects">
          <Box maw={360}>
            <TeamCardBody
              team={{ slug: "widgets", name: "Widgets", kindLabel: "Team", memberCount: 3 }}
              href="#widgets"
              members={
                <Group component="span" gap={6} wrap="nowrap">
                  <Avatar.Group spacing={6}>
                    {WIDGETS_PEOPLE.map((person) => (
                      <PersonAvatar
                        key={person.id}
                        person={{ id: null, name: person.name, photo: person.avatar }}
                        size={18}
                      />
                    ))}
                  </Avatar.Group>
                  {WIDGETS_PEOPLE.length} members
                </Group>
              }
              facts={
                <PageFact icon={CONCEPTS.service.icon}>
                  <Group component="span" gap="sm">
                    {["widgets-api", "widgets-web"].map((service) => (
                      <InlineReference
                        key={service}
                        href={`/services/${service}`}
                        label={service}
                      />
                    ))}
                  </Group>
                </PageFact>
              }
            />
          </Box>
        </Variant>
        <Variant label="A department, named with what it’s part of">
          <Box maw={360}>
            <TeamCardBody
              team={{
                slug: "platform",
                name: "Platform",
                kindLabel: "Department",
                memberCount: 42,
                childCount: 5,
                parent: { slug: "engineering", name: "Engineering" },
              }}
              href="#platform"
            />
          </Box>
        </Variant>
        <Variant label="Only its name known yet">
          <Box maw={360}>
            <TeamCardBody team={{ slug: "widgets", name: "Widgets" }} href="#widgets" />
          </Box>
        </Variant>
      </Entry>

      <Entry
        name="IdentityCardLayout"
        from="@graffiti/ui/people/IdentityCardLayout"
        purpose="The layout person and team cards share, so the two line up the same way: a 48px avatar or mark centered beside the name and its handle line, the card’s own parts, then its facts under a divider. PersonCardBody and TeamCardBody draw it; reach for it only for a new kind of identity card."
        props={[
          ["mark, name, href, handle", "the header"],
          ["children", "between the header and the facts"],
          ["facts", "one PageFact each, under a divider"],
          ["footer", "along the bottom"],
        ]}
        insteadOf="a card header of an app’s own"
      >
        <Variant label="A person’s and a team’s card, side by side">
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
            <Box maw={360}>
              <PersonCardBody
                person={{
                  username: "namey",
                  name: "Namey McFakerson",
                  title: "Senior Engineer",
                  team: { slug: "widgets", name: "Widgets" },
                  location: "Japan, Remote",
                  timeZone: "GMT+09:00 Japan Standard Time (Tokyo)",
                }}
                href="#namey"
              />
            </Box>
            <Box maw={360}>
              <TeamCardBody
                team={{
                  slug: "widgets",
                  name: "Widgets",
                  kindLabel: "Team",
                  memberCount: 23,
                  parent: { slug: "engineering", name: "Engineering" },
                }}
                href="#widgets"
              />
            </Box>
          </SimpleGrid>
        </Variant>
      </Entry>

      <Entry
        name="PageFact"
        from="@graffiti/ui/PageFact"
        purpose="One dimmed fact with an icon, on a page’s side column or a hover card. EmailFact is someone’s address, going onto a second line at its @ when it’s long. mark takes the icon’s place for a flag, a status dot, or a time-of-day icon, in the same 16px slot, so every fact’s words start in one column."
        props={[
          ["icon", "a Phosphor icon"],
          ["mark", "something drawn another way, in the icon’s place"],
          ["title", "a tip for the whole fact"],
        ]}
        insteadOf="an icon and text in a Group"
      >
        <Variant label="Facts in a column">
          <Stack gap={6} maw={360}>
            <PageFact icon={UsersThreeIcon}>23 members</PageFact>
            <EmailFact email="namey@example.com" />
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="UnreachableFact"
        from="@graffiti/ui/UnreachableFact"
        purpose="A fact’s value when it couldn’t be read, under its label in a page’s side column: “Didn’t load” and Retry. For a read that throws, draw it from a PagePart’s failed, with the failure’s own retry."
        props={[["retry", "asks for the fact again, by itself too: usePartRetry(refetch)"]]}
        insteadOf="leaving the fact out, which says there’s none"
      >
        <Variant label="Under its label">
          <Stack gap={4}>
            <Text size="xs" c="dimmed">
              On call
            </Text>
            <UnreachableFactDemo />
          </Stack>
        </Variant>
      </Entry>

      <Entry
        name="GraffitiCard"
        from="@graffiti/ui/connect/GraffitiCard"
        purpose="Any Graffiti card, from a card in a Graffiti answer: a person or a team as their card above, and a service, wiki page, ticket or merge request as a ReferenceCard with its kind’s mark. A card is a snapshot, so it says when it was read. Put it in a ReferenceHoverCard for a reference in a sentence, or a ReferenceEmbed on its own line."
        props={[
          [
            "card",
            "a card from @graffiti/shared/connect/cards.ts, checked with parseGraffitiCards",
          ],
        ]}
        insteadOf="drawing a Graffiti answer’s JSON"
      >
        {(
          [
            ["A Jira ticket", TICKET],
            ["A service", SERVICE],
            ["A wiki page", WIKI],
            ["A pull request", MERGE_REQUEST],
            ["A person", PERSON],
            ["A team", TEAM],
          ] as const
        ).map(([label, card]) => (
          <Variant key={card.id} label={label}>
            <Box maw={400}>
              <ReferenceEmbed href={card.url}>
                <GraffitiCard card={card} />
              </ReferenceEmbed>
            </Box>
          </Variant>
        ))}
        <Variant label="ReferenceHoverCard over an InlineReference: hover the link">
          <Text size="sm">
            The last blocker is{" "}
            <ReferenceHoverCard card={<GraffitiCard card={TICKET} />}>
              <InlineReference
                href={TICKET.url}
                mark={<KanbanIcon weight="bold" />}
                markColor="var(--mantine-color-indigo-filled)"
                label={TICKET.title}
                qualifier={TICKET.id}
              />
            </ReferenceHoverCard>
            .
          </Text>
        </Variant>
      </Entry>

      <Entry
        name="graffitiCardIslands"
        from="@graffiti/ui/connect/cardIslands"
        imports={`import { GraffitiCardsProvider, graffitiCardIslands } from "@graffiti/ui/connect/cardIslands"`}
        purpose="Islands for the person, team, wiki and github directives in a Graffiti answer’s Markdown, drawn from the answer’s cards (GraffitiCardsProvider) and fetching nothing. A reference with no card draws as written, linking to Graffiti’s page, never as a lock. Pass them through wordsIslands, with urlTransform={withoutRemoteContent}, since the text is someone else’s."
        props={[
          ["origin", "Graffiti’s origin, for references with no card"],
          ["cards (GraffitiCardsProvider)", "the answer’s cards map"],
        ]}
      >
        <Variant label="An answer with its cards: hover the references">
          <GraffitiCardsProvider cards={CARDS}>
            <Markdown islands={ISLANDS} urlTransform={withoutRemoteContent}>
              {ANSWER}
            </Markdown>
          </GraffitiCardsProvider>
        </Variant>
      </Entry>
    </Stack>
  );
}

/** A fact that never loads, however often it's asked for. */
function UnreachableFactDemo() {
  const retry = usePartRetry(
    () =>
      new Promise((resolve) => {
        setTimeout(resolve, 1500);
      }),
  );
  return <UnreachableFact retry={retry} />;
}
