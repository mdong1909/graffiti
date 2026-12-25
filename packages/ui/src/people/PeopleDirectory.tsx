import { Box, Group, SimpleGrid, Text } from "@mantine/core";

import { AccountAvatar } from "../AccountAvatar.tsx";
import { AppLink } from "../AppLink.tsx";
import { Section } from "../Section.tsx";
import { Sections } from "../Sections.tsx";

import rowClasses from "./LinkedRow.module.css";

export type DirectoryPerson = {
  id: string;
  name: string;
  /** Their picture. Without one they get their initials. */
  src?: string | undefined;
  /** Their own page. */
  href: string;
  /** Under the name: their role, or how to reach them. */
  caption: string;
  /** A third line, for what sets them apart: "Admin". */
  detail?: string | undefined;
};

type PeopleDirectoryProps = {
  /** A group with nobody in it is left out. */
  groups: ReadonlyArray<{
    title: string;
    people: ReadonlyArray<DirectoryPerson>;
  }>;
};

/** Everyone, in columns under a heading for each group. Each row is one link to the person's page. */
export const PeopleDirectory = ({ groups }: PeopleDirectoryProps) => (
  <Sections>
    {groups
      .filter(({ people }) => people.length > 0)
      .map(({ title, people }) => (
        <Section key={title} title={title}>
          <SimpleGrid cols={{ base: 1, xs: 2, lg: 3 }} spacing="md" verticalSpacing="md">
            {people.map((person) => (
              <PersonRow key={person.id} {...person} />
            ))}
          </SimpleGrid>
        </Section>
      ))}
  </Sections>
);

const PersonRow = ({ name, src, href, caption, detail }: DirectoryPerson) => (
  <Group gap="sm" wrap="nowrap" w="fit-content" maw="100%" className={rowClasses.row}>
    <AccountAvatar name={name} src={src} size={36} />
    <Box miw={0} lh={1.3}>
      <Text size="sm" truncate>
        <AppLink href={href} className={rowClasses.name}>
          {name}
        </AppLink>
      </Text>
      <Text size="xs" c="dimmed" truncate title={caption}>
        {caption}
      </Text>
      {detail && (
        <Text size="xs" c="dimmed" truncate>
          {detail}
        </Text>
      )}
    </Box>
  </Group>
);
