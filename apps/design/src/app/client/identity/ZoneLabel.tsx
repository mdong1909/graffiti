import type { TimeZone } from "@graffiti/shared/people/timeZone.ts";
import { wallClock } from "@graffiti/shared/time/time.ts";
import { PlaceholderShape, PlaceholderText } from "@graffiti/ui/loading/Placeholder";
import { TimeOfDayIcon } from "@graffiti/ui/people/TimeOfDayIcon";
import { ZoneTime } from "@graffiti/ui/people/ZoneTime";
import { useNow, useTimeClock } from "@graffiti/ui/TimeProvider";
import { Group, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";

/**
 * A time zone's clock, read top to bottom: what time it is there, ended by how far that is from
 * you ("Your time" for your own zone), then who's there before the zone's name, so the faces read
 * as the zone's people. The rows of a `TimeZoneTimeline` start with one, and the homepage's Time
 * zones panel is these alone. Inside a `Placeholder`, a `zone` of `undefined` (not known yet) draws
 * the same lines as bars.
 */
export function ZoneLabel({
  zone,
  at,
  people,
  compare = true,
}: {
  zone: (TimeZone & { iana: string }) | undefined;
  /** The moment to tell, now by default. */
  at?: number | undefined;
  /** Who's there, usually `ZonePeople`. */
  people?: ReactNode | undefined;
  /** `false` leaves out how far the zone is from you. */
  compare?: boolean | undefined;
}) {
  const now = useNow();
  const { timeZone: viewerZone } = useTimeClock();
  const when = at ?? now;
  const dayShift =
    when === null || !zone
      ? 0
      : wallClock(when, zone.iana).date.localeCompare(wallClock(when, viewerZone).date);
  return (
    <Stack gap={4} miw={0}>
      <Group gap={6} wrap="nowrap">
        <TimeOfDayIcon iana={zone?.iana ?? null} {...(when !== null && { at: when })} />
        <ZoneTime timeZone={zone} at={at} size="lg" compare={compare && "badge"} />
        {dayShift !== 0 && (
          <Text size="xs" c="dimmed" style={{ whiteSpace: "nowrap" }}>
            {dayShift > 0 ? "next day" : "previous day"}
          </Text>
        )}
      </Group>
      <Group gap={6} wrap="nowrap" miw={0}>
        {zone ? people : <PlaceholderShape width={18} />}
        <Text size="xs" c="dimmed" truncate>
          <PlaceholderText width={110}>{zone?.name}</PlaceholderText>
        </Text>
      </Group>
    </Stack>
  );
}
