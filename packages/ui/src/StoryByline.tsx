import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import { Group, Text, Tooltip } from "@mantine/core";
import { ArrowUpRightIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { Mark } from "./Mark.tsx";

/** A story's source as its byline marks it: the app's look for it, and its name for the label. */
export type StorySource = { icon: Icon; color: ToolColor; label: string };

/**
 * The line under a news story's title and summary: where it was posted, who wrote it, and when.
 * Its parts look different (a colored mark and a name, a face and a name, a time), so nothing
 * separates them. The source is a mark, named only for screen readers and in a tip on hover, with the
 * space or product it was posted in beside it. In a row whose own mark already names the source
 * (a homepage panel's), leave `source` out: the place then follows who wrote it, dimmed.
 * Press and announcements name their `outlet` instead of authors, with an arrow, since they open
 * on its site.
 */
export function StoryByline({
  source,
  place,
  authors,
  outlet,
  time,
}: {
  /** Its source's look; left out where the row's mark already says it. */
  source?: StorySource | undefined;
  /** The space, product, or section it was posted in, when its source has one. */
  place?: string | null | undefined;
  /** Who wrote it, as the app names people (`PersonName`, size `xs`, dimmed). */
  authors?: ReactNode | undefined;
  /** The site a link to someone else's page is on ("Benefits portal"). */
  outlet?: string | null | undefined;
  /** When it was published (`RelativeTime`, or `CalendarDate` when only its day is known). */
  time?: ReactNode;
}) {
  return (
    // Under a story, a phone's width wraps the time to a second line rather than cutting a name
    // short; in a row, whose summary is one line, there's no time here to make room for.
    <Group gap="4px 12px" wrap={source ? "wrap" : "nowrap"} fz="xs" c="dimmed" miw={0}>
      {source && (
        <Group gap={6} wrap="nowrap" miw={0} style={{ flexShrink: 0 }}>
          <Tooltip label={source.label}>
            <span style={{ display: "inline-flex" }}>
              <Mark color={source.color} icon={source.icon} size="xs" label={source.label} />
            </span>
          </Tooltip>
          {place && (
            <Text span fz="xs" fw={500} c="var(--mantine-color-text)">
              {place}
            </Text>
          )}
        </Group>
      )}
      {authors}
      {outlet && (
        <Group gap={4} wrap="nowrap" style={{ flexShrink: 0 }}>
          <Text span fz="xs">
            {outlet}
          </Text>
          <ArrowUpRightIcon size={12} aria-hidden />
        </Group>
      )}
      {!source && place && (
        <Text span fz="xs" truncate>
          {place}
        </Text>
      )}
      {time}
    </Group>
  );
}
