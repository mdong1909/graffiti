import { PlaceholderShape, PlaceholderText } from "@graffiti/ui/loading/Placeholder";
import { Box, Group, Text } from "@mantine/core";
import type { ReactNode } from "react";
import { useView } from "react-fate";

import type { PersonRef } from "./person.ts";
import { PersonAvatar } from "./PersonAvatar.tsx";
import { PersonHoverCard } from "./PersonHoverCard.tsx";
import { PersonName } from "./PersonName.tsx";
import { PersonRowView } from "./views.ts";

import rowClasses from "@graffiti/ui/people/LinkedRow.module.css";

/** What a row knows about a person, for captions and details built from it. */
export type PersonRowData = NonNullable<ReturnType<typeof usePersonRow>>;

function usePersonRow(person: PersonRef | undefined) {
  return useView(PersonRowView, person);
}

/**
 * Avatar, name and a second line (their title unless `caption` is given). The whole row is one
 * link to the profile (see `LinkedRow.module.css`) and opens the hover card; it's only as wide as
 * its content so empty grid space next to it doesn't. Inside a `Placeholder`, a `person` of
 * `undefined` (not known yet) draws the row's placeholder: a gray photo and a bar for each line.
 */
export function PersonRow({
  person,
  caption,
  detail,
  avatarSize = 28,
  hoverCard = true,
}: {
  person: PersonRef | undefined;
  caption?: ReactNode;
  /** An optional third line, like their local time. */
  detail?: ReactNode | ((person: PersonRowData) => ReactNode);
  avatarSize?: number;
  /** Off inside another hover card. */
  hoverCard?: boolean;
}) {
  const data = usePersonRow(person);
  if (!data) {
    return <PersonRowPlaceholder avatarSize={avatarSize} detail={detail !== undefined} />;
  }
  const secondLine = caption ?? data.title;
  const thirdLine = typeof detail === "function" ? detail(data) : detail;
  const row = (
    <Group gap="sm" wrap="nowrap" w="fit-content" maw="100%" className={rowClasses.row}>
      {/* The name links the whole row (`LinkedRow.module.css`). */}
      <PersonAvatar person={data} size={avatarSize} linked={false} style={{ flexShrink: 0 }} />
      <Box miw={0} lh={1.3}>
        <Box style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          <PersonName
            person={data}
            size="sm"
            avatar={false}
            hoverCard={false}
            className={rowClasses.name}
          />
        </Box>
        {secondLine && (
          <Text
            size="xs"
            c="dimmed"
            truncate
            // A long title is cut off; the hover card shows it whole, and without one, this does.
            title={!hoverCard && typeof secondLine === "string" ? secondLine : undefined}
          >
            {secondLine}
          </Text>
        )}
        {thirdLine && (
          <Text size="xs" c="dimmed" truncate>
            {thirdLine}
          </Text>
        )}
      </Box>
    </Group>
  );
  return hoverCard ? (
    <PersonHoverCard username={data.id} name={data.name ?? data.id}>
      {row}
    </PersonHoverCard>
  ) : (
    row
  );
}

/** A `PersonRow` not known yet, line for line: the photo's size, the name, the title, a detail. */
function PersonRowPlaceholder({ avatarSize, detail }: { avatarSize: number; detail: boolean }) {
  return (
    <Group gap="sm" wrap="nowrap" w="fit-content" maw="100%">
      <PlaceholderShape width={avatarSize} />
      <Box miw={0} lh={1.3}>
        <Box>
          <Text span size="sm">
            <PlaceholderText width={110} />
          </Text>
        </Box>
        <Text size="xs" truncate>
          <PlaceholderText width={140} />
        </Text>
        {detail && (
          <Text size="xs" truncate>
            <PlaceholderText width={90} />
          </Text>
        )}
      </Box>
    </Group>
  );
}
