import { ActivityGraph } from "@graffiti/charts/people/ActivityGraph.tsx";
import { defaultProfileColor } from "@graffiti/shared/people/profile-color.ts";
import { PersonProfile } from "@graffiti/shell/people/PersonProfile.tsx";
import { PersonLog } from "@graffiti/ui/PersonLog";
import { Section } from "@graffiti/ui/Section";
import { useNow } from "@graffiti/ui/TimeProvider";
import { Stack } from "@mantine/core";
import { PencilSimpleIcon, UsersThreeIcon } from "@phosphor-icons/react";

import { PEOPLE, VIEWER } from "../../estate/settings/people";
import { FEED_EVENTS } from "../feed/parts/feed-events";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "A person",
  summary:
    "One person’s year as a calendar, colored by the tools they worked in, then everything they did, a line each. Their own color washes the page. Who they are and how to reach them is at the side.",
  tradeOff: "People edit their own profile in their settings, not here.",
  status: "mirror",
  order: 2,
};

export const Sketch = () => {
  const now = useNow() ?? 0;

  return (
    PERSON && (
      <PersonProfile
        name={PERSON.name}
        color={defaultProfileColor(PERSON.id)}
        role={PERSON.role}
        isAdmin={PERSON.isAdmin}
        email={PERSON.email}
        whatsappNumber={PERSON.whatsappNumber}
        joinedAt={PERSON.joinedAt.getTime()}
        lastActiveAt={now - 5 * 60_000}
        actions={[
          {
            label: "Edit profile",
            icon: PencilSimpleIcon,
            group: "primary",
            href: "/tools/settings",
          },
          {
            label: "Members",
            icon: UsersThreeIcon,
            group: "other",
            href: "/tools/settings",
          },
        ]}
      >
        <Section title="Activity">
          <Stack gap="md">
            <ActivityGraph activity={drawYear(now)} sources={SOURCES} />
            <Log />
          </Stack>
        </Section>
      </PersonProfile>
    )
  );
};

const PERSON = PEOPLE.find(({ name }) => name === VIEWER);

const SOURCES = [
  { id: "files", label: "Files", color: "orange" },
  { id: "esignature", label: "Signing", color: "violet" },
  { id: "issues", label: "Issues", color: "indigo" },
] as const;

const DAY = 86_400_000;

const toDate = (at: number) => new Date(at).toISOString().slice(0, 10);

/** A made-up year, the same each time: most weekdays, a little in each tool. */
const drawYear = (now: number) => ({
  start: toDate(now - 364 * DAY),
  end: toDate(now),
  days: Array.from({ length: 365 }, (_, index) => index)
    .filter((index) => (index * 7919) % 11 < 5)
    .map((index) => ({
      date: toDate(now - index * DAY),
      source: SOURCES[(index * 31) % SOURCES.length]?.id ?? "files",
      count: 1 + ((index * 104_729) % 7),
    })),
});

const Log = () => {
  const now = useNow() ?? 0;

  return (
    <PersonLog
      label="Activity"
      loadMore={null}
      events={FEED_EVENTS.filter(({ actorName }) => actorName === PERSON?.name).map(
        ({ minutesAgo, ...event }) => ({
          ...event,
          at: now - minutesAgo * 60_000,
        }),
      )}
    />
  );
};
