import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { calendarDayAt } from "@graffiti/shared/time/time.ts";
import type { WhatsNewEntry } from "@graffiti/shared/whats-new/entries.ts";
import { Badge } from "@graffiti/ui/Badge";
import { CalendarDate } from "@graffiti/ui/CalendarDate";
import { Mark } from "@graffiti/ui/Mark";
import { Markdown } from "@graffiti/ui/markdown/Markdown";
import { StatusDot } from "@graffiti/ui/StatusDot";
import { useTimeClock } from "@graffiti/ui/TimeProvider";
import { Anchor, Box, Group, Stack, Text } from "@mantine/core";
import type { Icon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import { fbs } from "fbtee";
import type { ReactElement, ReactNode } from "react";

/** What an entry's mark looks like: its tool's icon and color, or the app's; gray without one. */
export interface WhatsNewEntryLook {
  icon: Icon;
  color?: ToolColor | "gray" | undefined;
}

/** An entry's mark for the app: given each entry, its look. */
export type WhatsNewLook = (entry: WhatsNewEntry) => WhatsNewEntryLook;

/**
 * One entry: its tool's mark, its title (linked when it has a link), what changed, a host release's
 * version, the day it shipped, and a blue dot while it's new to the viewer. `anchor` gives the row
 * its entry's id as its element id, so `/whats-new#host-0.4.1` opens the list at that release.
 */
export function WhatsNewRow({
  entry,
  look,
  isNew,
  beside,
  anchor = false,
}: {
  entry: WhatsNewEntry;
  look: WhatsNewLook;
  isNew: boolean;
  /** After the title and version: whose computers run a release, as badges. They wrap under it. */
  beside?: ReactNode;
  /** Only on the full list, so a page with Help open beside it has each id once. */
  anchor?: boolean | undefined;
}): ReactElement {
  const { icon, color } = look(entry);
  const { timeZone } = useTimeClock();
  return (
    <Group gap={10} wrap="nowrap" align="flex-start" py={6} id={anchor ? entry.id : undefined}>
      <Mark color={color ?? "gray"} icon={icon} />
      <Stack gap={2} miw={0} style={{ flex: 1 }}>
        <Group gap="4px 6px">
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
          {beside}
        </Group>
        <Text size="xs" c="dimmed" component="div">
          {/* The app's own entries are files in its repo, so their links work. A host release's
              notes come from outside it. */}
          <Markdown compact remoteContent={entry.version === undefined}>
            {entry.body}
          </Markdown>
        </Text>
      </Stack>
      {/* As tall as the title's line, so the date is level with it. */}
      <Group
        gap={6}
        wrap="nowrap"
        h="calc(var(--mantine-font-size-sm) * var(--mantine-line-height-sm))"
      >
        <Text size="xs" c="dimmed">
          <CalendarDate
            // The day as written, in the zone the page is drawn in, which the server knows too.
            at={calendarDayAt(entry.date, timeZone) ?? entry.at}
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
