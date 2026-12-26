import { lineText, withoutActor } from "@graffiti/shared/lines/lineSentence.ts";
import { defaultProfileColor } from "@graffiti/shared/people/profile-color.ts";
import { tintText } from "@graffiti/shared/theme/color.ts";
import { Box, Card, Group, SimpleGrid, Stack, Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { PulseIcon } from "@phosphor-icons/react";

import { AppLink } from "../AppLink.tsx";
import type { MarkColor } from "../Mark.tsx";
import { OverlapStack } from "../OverlapStack.tsx";
import { RelativeTime } from "../RelativeTime.tsx";
import { Section } from "../Section.tsx";
import { Sections } from "../Sections.tsx";
import { TimePlace } from "../timePlace.ts";
import { useNow } from "../TimeProvider.tsx";
import { PersonAvatar } from "./PersonAvatar.tsx";
import { TeamMark } from "./TeamMark.tsx";

import rowClasses from "./LinkedRow.module.css";
import classes from "./PeopleDirectory.module.css";

export type DirectoryPerson = {
  id: string;
  name: string;
  /** Their picture. Without one they get their initials, in their color. */
  src?: string | undefined;
  /** Their own page. */
  href: string;
  /** What they are in the estate: "Council, admin". */
  role: string;
  isViewer: boolean;
  /** The latest thing they did, or null for nothing yet. */
  lastEvent: {
    title: string;
    sentence: string;
    at: number;
    icon: Icon;
    color: MarkColor;
  } | null;
};

type PeopleDirectoryProps = {
  estate: { id: string; name: string; src?: string | undefined };
  /** The viewer is shown first, apart from theirs. A group with nobody else in it is left out. */
  groups: ReadonlyArray<{
    title: string;
    people: ReadonlyArray<DirectoryPerson>;
  }>;
};

const WEEK = 7 * 86_400_000;

/** Faces shown in the estate's stack before the rest fold into its "+N". */
const FACES_SHOWN = 5;

/**
 * Everyone in an estate: the viewer, the estate with who's been active, then a grid of faces for each
 * group, with the last thing each did. A face opens the person's page.
 */
export const PeopleDirectory = ({ estate, groups }: PeopleDirectoryProps) => {
  const everyone = groups.flatMap(({ people }) => people);
  const viewer = everyone.filter(({ isViewer }) => isViewer);

  return (
    <Sections>
      {viewer.length > 0 && (
        <Section title="You">
          <PersonGrid people={viewer} />
        </Section>
      )}
      <Section title="Your estate">
        <EstateCard estate={estate} people={everyone} />
      </Section>
      {groups
        .map(({ title, people }) => ({ title, people: people.filter(({ isViewer }) => !isViewer) }))
        .filter(({ people }) => people.length > 0)
        .map(({ title, people }) => (
          <Section key={title} title={title}>
            <PersonGrid people={people} />
          </Section>
        ))}
    </Sections>
  );
};

type EstateCardProps = {
  estate: PeopleDirectoryProps["estate"];
  people: ReadonlyArray<DirectoryPerson>;
};

const EstateCard = ({ estate, people }: EstateCardProps) => {
  const now = useNow();
  const active =
    now === null
      ? []
      : people.filter(({ lastEvent }) => lastEvent !== null && now - lastEvent.at < WEEK);
  // Whoever's been active, or everyone when no one has, so the stack is never empty.
  const faces = active.length > 0 ? active : people;

  return (
    <Card p="var(--graffiti-card-padding)">
      <Stack gap="sm">
        <Group gap="sm" wrap="nowrap">
          <TeamMark
            team={{
              id: estate.id,
              name: estate.name,
              photo: estate.src,
              color: defaultProfileColor(estate.id),
            }}
            size={40}
          />
          <Box miw={0} lh={1.3}>
            <Text fw={600} truncate>
              {estate.name}
            </Text>
            <Text size="xs" c="dimmed">
              {people.length === 1 ? "1 person" : `${people.length} people`}
            </Text>
          </Box>
        </Group>
        <Group gap={8} wrap="nowrap">
          <OverlapStack
            size={20}
            max={FACES_SHOWN}
            items={faces.map((person) => ({
              key: person.id,
              name: person.name,
              mark: <PersonAvatar person={toIdentity(person)} size={20} />,
            }))}
          />
          {now !== null && (
            <Group gap={5} wrap="nowrap" miw={0}>
              <PulseIcon
                size={14}
                weight="bold"
                color={active.length > 0 ? tintText("green") : "var(--mantine-color-dimmed)"}
              />
              <Text size="xs" c="dimmed" truncate>
                {active.length} of {people.length} active this week
              </Text>
            </Group>
          )}
        </Group>
      </Stack>
    </Card>
  );
};

const PersonGrid = ({ people }: { people: ReadonlyArray<DirectoryPerson> }) => (
  <SimpleGrid cols={{ base: 1, xs: 2, lg: 3 }} spacing="md" verticalSpacing="md">
    {people.map((person) => (
      <PersonRow key={person.id} person={person} />
    ))}
  </SimpleGrid>
);

/** The name's link covers the whole row (`LinkedRow.module.css`). */
const PersonRow = ({ person }: { person: DirectoryPerson }) => {
  const { name, href, role, lastEvent } = person;

  return (
    <Group gap="sm" wrap="nowrap" w="fit-content" maw="100%" className={rowClasses.row}>
      <PersonAvatar person={toIdentity(person)} size={36} style={{ flexShrink: 0 }} />
      <Box miw={0} lh={1.3}>
        <Text size="sm" fw={500} truncate>
          <AppLink href={href} className={rowClasses.name}>
            {name}
          </AppLink>
        </Text>
        <Text size="xs" c="dimmed" truncate>
          {role}
        </Text>
        <Text size="xs" mt={3} c="dimmed" component="div" className={classes.last}>
          {lastEvent ? <LastEvent event={lastEvent} /> : "Nothing yet"}
        </Text>
      </Box>
    </Group>
  );
};

const LastEvent = ({ event }: { event: NonNullable<DirectoryPerson["lastEvent"]> }) => {
  const { icon: EventIcon, color, title, sentence, at } = event;
  const text = lineText(withoutActor(sentence), { target: title });

  return (
    <>
      <EventIcon size={14} weight="bold" color={tintText(color)} aria-hidden />
      <span className={classes.did} title={text}>
        {text}
      </span>
      <span className={classes.when}>
        ·{" "}
        <TimePlace value="column">
          <RelativeTime at={at} />
        </TimePlace>
      </span>
    </>
  );
};

const toIdentity = ({ id, name, src }: DirectoryPerson) => ({
  id,
  name,
  photo: src,
  color: defaultProfileColor(id),
});
