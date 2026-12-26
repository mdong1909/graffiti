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
import { ACTIVITY_SOURCES, drawYear } from "./parts/made-up-year";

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
            <ActivityGraph activity={drawYear(now)} sources={ACTIVITY_SOURCES} />
            <Log />
          </Stack>
        </Section>
      </PersonProfile>
    )
  );
};

const PERSON = PEOPLE.find(({ name }) => name === VIEWER);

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
