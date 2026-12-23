import { usePlaceholder } from "@graffiti/ui/loading/Placeholder";
import { Box, SimpleGrid, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";

import type { PersonRef } from "./person.ts";
import { PersonRow } from "./PersonRow.tsx";
import type { PersonRowData } from "./PersonRow.tsx";

/**
 * People as a grid of `PersonRow`s, with "and N more" when the list was cut short. Used for a
 * team's members and a manager's direct reports. `placeholder` is how many it usually shows:
 * inside a `Placeholder`, with no people yet, it draws that many placeholder rows.
 */
export function PersonGrid({
  people,
  hiddenCount = 0,
  caption,
  detail,
  placeholder = 0,
  caveat,
}: {
  people: ReadonlyArray<PersonRef> | undefined;
  hiddenCount?: number;
  /** Someone's second line instead of their title, by their username; nothing keeps the title. */
  caption?: ((username: string) => ReactNode) | undefined;
  /** Optional third line per person. */
  detail?: (person: PersonRowData) => ReactNode;
  placeholder?: number;
  /**
   * A small note under someone's row, by their username, lined up with their name: a caveat about
   * them, like a team member Backstage doesn't list. Nothing for everyone else.
   */
  caveat?: ((username: string) => ReactNode) | undefined;
}) {
  const placeholding = usePlaceholder() && (people === undefined || people.length === 0);
  const rows: ReadonlyArray<PersonRef | undefined> = placeholding
    ? Array.from({ length: placeholder }, () => undefined)
    : (people ?? []);
  return (
    <>
      {/* Rows top-aligned, so one with a caveat under it doesn't push its neighbors down. */}
      <SimpleGrid
        cols={{ base: 1, xs: 2, lg: 3 }}
        spacing="md"
        verticalSpacing="md"
        style={{ alignItems: "start" }}
      >
        {rows.map((person, index) => {
          const row = (
            <PersonRow
              // A placeholder row has no id, and its place is its identity.
              key={person?.id ?? index}
              person={person}
              avatarSize={36}
              caption={person && caption?.(String(person.id))}
              detail={detail}
            />
          );
          const note = person && caveat?.(String(person.id));
          return note ? (
            <Stack key={person.id} gap={4}>
              {row}
              {/* Under the name: the avatar's width and the row's gap. */}
              <Box pl={36 + 12}>{note}</Box>
            </Stack>
          ) : (
            row
          );
        })}
      </SimpleGrid>
      {hiddenCount > 0 && (
        <Text size="sm" c="dimmed">
          and {hiddenCount} more
        </Text>
      )}
    </>
  );
}
