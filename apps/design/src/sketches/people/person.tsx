import { PersonProfile } from "@graffiti/shell/people/PersonProfile.tsx";
import { PersonLog } from "@graffiti/ui/PersonLog";
import { Section } from "@graffiti/ui/Section";
import { useNow } from "@graffiti/ui/TimeProvider";
import { PencilSimpleIcon, UsersThreeIcon } from "@phosphor-icons/react";

import { PEOPLE, VIEWER } from "../../estate/settings/people";
import { EVENTS } from "../feed/parts/estate-feed";
import type { SketchInfo } from "../sketch";

export const sketch: SketchInfo = {
  title: "A person",
  summary:
    "One person’s log: everything they did, a line each with its time, day by day. Who they are and how to reach them is at the side.",
  tradeOff: "People edit their own profile in their settings, not here.",
  status: "mirror",
  order: 2,
};

export const Sketch = () =>
  PERSON && (
    <PersonProfile
      name={PERSON.name}
      role={PERSON.role}
      isAdmin={PERSON.isAdmin}
      email={PERSON.email}
      whatsappNumber={PERSON.whatsappNumber}
      joinedAt={PERSON.joinedAt.getTime()}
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
        <Log />
      </Section>
    </PersonProfile>
  );

const PERSON = PEOPLE.find(({ name }) => name === VIEWER);

const Log = () => {
  const now = useNow() ?? 0;

  return (
    <PersonLog
      label="Activity"
      loadMore={null}
      events={EVENTS.filter(({ actorName }) => actorName === PERSON?.name).map(
        ({ minutesAgo, ...event }) => ({
          ...event,
          at: now - minutesAgo * 60_000,
        }),
      )}
    />
  );
};
