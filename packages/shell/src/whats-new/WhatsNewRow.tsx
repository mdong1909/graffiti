import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { WhatsNewEntry } from "@graffiti/shared/whats-new/entries.ts";
import { Badge } from "@graffiti/ui/Badge";
import { CalendarDate } from "@graffiti/ui/CalendarDate";
import { Mark } from "@graffiti/ui/Mark";
import { Markdown } from "@graffiti/ui/markdown/Markdown";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { Anchor, Box, Group, Stack, Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { fbs } from "fbtee";
import type { ReactElement } from "react";

/** What an entry's mark looks like: its tool's icon and color, or the app's; gray without one. */
export interface WhatsNewEntryLook {
  icon: Icon;
  color?: ToolColor | undefined;
}

/** An entry's mark for the app: given each entry, its look. */
export type WhatsNewLook = (entry: WhatsNewEntry) => WhatsNewEntryLook;

// Noon on the entry's day on the viewer's clock, so the day shown is the day written.
function entryDay(entry: WhatsNewEntry): number {
  const [year = 0, month = 1, day = 1] = entry.date.split("-").map(Number);
  return new Date(year, month - 1, day, 12).getTime();
}

/**
 * One entry: its tool's mark, its title (linked when it has a link), what changed, a host release's
 * version, the day it shipped, and a blue dot while it's new to the viewer. `anchor` gives the row
 * its entry's id as its element id, so `/whats-new#host-0.4.1` opens the list at that release.
 */
export function WhatsNewRow({
  entry,
  look,
  isNew,
  anchor = false,
}: {
  entry: WhatsNewEntry;
  look: WhatsNewLook;
  isNew: boolean;
  /** Only on the full list, so a page with Help open beside it has each id once. */
  anchor?: boolean | undefined;
}): ReactElement {
  const { icon, color } = look(entry);
  return (
    <Group gap={10} wrap="nowrap" align="flex-start" py={6} id={anchor ? entry.id : undefined}>
      <Mark color={color ?? "gray"} icon={icon} />
      <Stack gap={2} miw={0} style={{ flex: 1 }}>
        <Group gap={6} wrap="nowrap">
          {entry.link === undefined ? (
            <Text size="sm" fw={500} truncate>
              {entry.title}
            </Text>
          ) : (
            <Anchor component={Link} href={entry.link} size="sm" fw={500} c="inherit" truncate>
              {entry.title}
            </Anchor>
          )}
          {entry.version === undefined ? null : (
            <Badge size="xs" tone="neutral">
              {entry.version}
            </Badge>
          )}
        </Group>
        <Text size="xs" c="dimmed" component="div">
          {/* The app's own entries are files in its repo, so their links work. A host release's
              notes come from outside it. */}
          <Markdown compact remoteContent={entry.version === undefined}>
            {entry.body}
          </Markdown>
        </Text>
      </Stack>
      <Group gap={6} wrap="nowrap" pt={2}>
        <Text size="xs" c="dimmed">
          <CalendarDate
            at={entryDay(entry)}
            verb={
              entry.version === undefined
                ? fbs("Shipped", "Tip on a What's new entry's date: the day it shipped")
                : fbs("Released", "Tip on a host release's date in What's new")
            }
          />
        </Text>
        <Box w={8}>
          {isNew ? (
            <StatusDot
              color="blue"
              size={8}
              label={fbs(
                "New",
                "Screen reader label for the dot on a What's new entry not seen yet",
              )}
            />
          ) : null}
        </Box>
      </Group>
    </Group>
  );
}
