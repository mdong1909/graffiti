// @ts-nocheck -- it reads records, and there is no server to type them yet

import { PlaceholderShape, PlaceholderText } from "@graffiti/ui/loading/Placeholder";
import { RowSummary } from "@graffiti/ui/RowSummary";
import { Box, Group, Text } from "@mantine/core";
import type { MantineSize } from "@mantine/core";
import type { ReactNode } from "react";
import { useView } from "react-fate";

import { PersonName } from "./PersonName.tsx";
import { showsTeamLead } from "./team.tsx";
import type { TeamRef } from "./team.tsx";
import { TeamHoverCard } from "./TeamHoverCard.tsx";
import { TeamMark } from "./TeamMark.tsx";
import { TeamName } from "./TeamName.tsx";
import { PersonRowView, TeamLeadRowView, TeamRowView } from "./views.ts";

import rowClasses from "@graffiti/ui/people/LinkedRow.module.css";

/**
 * A team wherever teams are listed: its mark, its name, and the lead under it as a `PersonName`
 * (their avatar and name). Like `PersonRow`, the whole row is one link to the team and opens its
 * hover card, and is only as wide as its content; the lead's name links to their profile with
 * their card. Every team row, card, and tile draws its lead this way, never on the mark. Its ref
 * must carry `TeamRowView`. Inside a `Placeholder`, a `team` of `undefined` (not known yet) draws
 * the row's placeholder: a gray mark and a bar for each line.
 */
export function TeamRow({
  team,
  caption,
  avatarSize = 36,
  nameSize = "sm",
  shownPeople,
}: {
  team: TeamRef | undefined;
  /** Said after the lead's name, or in its place when the team has no lead ("12 members"). */
  caption?: ReactNode;
  /**
   * People already shown right beside the row, by username (the profile it's on, the reporting
   * line next to it, a team page's leads). A lead among them is left out rather than repeated.
   */
  shownPeople?: ReadonlyArray<string> | undefined;
  avatarSize?: number;
  nameSize?: MantineSize;
}) {
  const data = useView(TeamRowView, team);
  const lead = useView(TeamLeadRowView, data?.lead ?? undefined);
  const leadPerson = useView(PersonRowView, lead?.person ?? undefined);
  if (!data) {
    return <TeamRowPlaceholder avatarSize={avatarSize} nameSize={nameSize} />;
  }
  const person =
    leadPerson && showsTeamLead(String(leadPerson.id), shownPeople) ? leadPerson : undefined;
  const line = person ? (
    <RowSummary who={<PersonName person={person} size="xs" c="dimmed" fw={400} />} text={caption} />
  ) : (
    caption
  );
  return (
    <TeamHoverCard slug={data.id} name={data.name}>
      <Group gap="sm" wrap="nowrap" w="fit-content" maw="100%" className={rowClasses.row}>
        <TeamMark team={data} size={avatarSize} />
        <Box miw={0} lh={1.3}>
          <Box style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            <TeamName
              team={data}
              size={nameSize}
              fw={nameSize === "sm" ? 500 : 600}
              hoverCard={false}
              className={rowClasses.name}
            />
          </Box>
          {line && (
            <Text component="div" size="xs" c="dimmed" truncate>
              {line}
            </Text>
          )}
        </Box>
      </Group>
    </TeamHoverCard>
  );
}

/** A `TeamRow` not known yet, line for line: the mark's size, the name, the line under it. */
function TeamRowPlaceholder({
  avatarSize,
  nameSize,
}: {
  avatarSize: number;
  nameSize: MantineSize;
}) {
  return (
    <Group gap="sm" wrap="nowrap" w="fit-content" maw="100%">
      <PlaceholderShape width={avatarSize} />
      <Box miw={0} lh={1.3}>
        <Box>
          <Text span size={nameSize}>
            <PlaceholderText width={100} />
          </Text>
        </Box>
        <Text component="div" size="xs" truncate>
          <PlaceholderText width={70} />
        </Text>
      </Box>
    </Group>
  );
}
