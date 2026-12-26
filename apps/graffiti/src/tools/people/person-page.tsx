import { ActivityGraph } from "@graffiti/charts/people/ActivityGraph.tsx";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { TEAM_MEMBER_ROLE_MAP } from "@graffiti/shared/constants/teams-translations.ts";
import { defaultProfileColor } from "@graffiti/shared/people/profile-color.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import type { EntityPageAction } from "@graffiti/shell/layouts/EntityPageActions.tsx";
import { PersonProfile } from "@graffiti/shell/people/PersonProfile.tsx";
import { EmptyNote } from "@graffiti/ui/EmptyNote";
import { PersonLog } from "@graffiti/ui/PersonLog";
import type { PersonLogEvent } from "@graffiti/ui/PersonLog";
import { Section } from "@graffiti/ui/Section";
import { Stack } from "@mantine/core";
import { PencilSimpleIcon, PulseIcon, UsersThreeIcon } from "@phosphor-icons/react";
import { useMemo } from "react";

import { useSession } from "../../client/auth/session";
import { useCurrentTeam } from "../../client/team/team-provider";
import { ESTATE_SETTINGS_PATH } from "../../shared/estate-settings";
import { EVENT_SOURCES, toEventLook } from "../feed/event-looks";
import type { PersonEventRow, PersonProfileRow } from "./views";

type PersonPageProps = {
  person: PersonProfileRow;
  /** What they did, the latest first. */
  events: ReadonlyArray<PersonEventRow>;
  /** Loads the events before these; null once there are none. */
  loadMore: (() => Promise<void>) | null;
};

export const PersonPage = ({ person, events, loadMore }: PersonPageProps) => {
  const { user } = useSession();
  const { access } = useCurrentTeam();
  const { name, avatarImageId, role, isAdmin, email, whatsappNumber, joinedAt, activity } = person;

  const logged = useMemo(() => events.map(toLogEvent), [events]);
  const actions: Array<EntityPageAction> = [];

  if (Number(person.id) === user.id) {
    actions.push({
      label: "Edit profile",
      icon: PencilSimpleIcon,
      group: "primary",
      href: "/settings",
    });
  }

  if (hasPermission(access, "people.manage")) {
    actions.push({
      label: "Members",
      icon: UsersThreeIcon,
      group: "other",
      href: `${ESTATE_SETTINGS_PATH}#members`,
    });
  }

  return (
    <PersonProfile
      name={name}
      src={formatAvatarUrl(avatarImageId)}
      color={defaultProfileColor(String(person.id))}
      role={TEAM_MEMBER_ROLE_MAP[role]}
      isAdmin={isAdmin}
      email={email}
      whatsappNumber={whatsappNumber}
      joinedAt={joinedAt}
      lastActiveAt={events[0]?.at ?? null}
      actions={actions}
    >
      {hasPermission(access, "feed.view") && (
        <Section title="Activity">
          {events.length === 0 ? (
            <EmptyNote icon={PulseIcon} bordered>
              Nothing yet
            </EmptyNote>
          ) : (
            <Stack gap="md">
              {activity && <ActivityGraph activity={activity} sources={EVENT_SOURCES} />}
              <PersonLog label="Activity" events={logged} loadMore={loadMore} />
            </Stack>
          )}
        </Section>
      )}
    </PersonProfile>
  );
};

const toLogEvent = ({ id, kind, ...event }: PersonEventRow): PersonLogEvent => ({
  ...event,
  ...toEventLook(kind),
  id: String(id),
});
