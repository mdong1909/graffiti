import type { TimeZone } from "@graffiti/shared/people/timeZone.ts";
import { OnLeaveBadge } from "@graffiti/ui/people/OnLeaveBadge";
import { Box } from "@mantine/core";
import type { ReactNode } from "react";

import { CountryLabel } from "./CountryLabel.tsx";
import { LocalTime } from "./LocalTime.tsx";

/**
 * Where someone is right now, for a line in a list of people: "☀ 4:51 PM" then a flag and "Japan". The
 * time comes first, so a long country is what gets cut, never the time. `withTime={false}`
 * or `withPlace={false}` leave out the time or the country, for lists that show a shared
 * one elsewhere. Someone on leave has that in place of the time, which would say they're around, and
 * says it even where the time is left out. `null` when there's nothing to show.
 */
export function personWhereabouts(
  person: { timeZone?: TimeZone | null; location?: string | null; isOnLeave?: boolean },
  { withTime = true, withPlace = true }: { withTime?: boolean; withPlace?: boolean } = {},
): ReactNode {
  const time = person.isOnLeave ? (
    <OnLeaveBadge size="xs" />
  ) : withTime && person.timeZone ? (
    <LocalTime timeZone={person.timeZone} withName={false} iconSize={12} />
  ) : null;
  const place = withPlace && person.location ? <CountryLabel location={person.location} /> : null;
  if (!time || !place) {
    return time ?? place;
  }
  return (
    <>
      {time}{" "}
      <Box component="span" ml={6}>
        {place}
      </Box>
    </>
  );
}
