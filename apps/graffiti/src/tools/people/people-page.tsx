import { formatMemberAccess } from "@graffiti/shared/constants/teams-translations.ts";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { ToolHomePage } from "@graffiti/shell/layouts/ToolHomePage.tsx";
import { PeopleDirectory } from "@graffiti/ui/people/PeopleDirectory";

import { useSession } from "../../client/auth/session";
import { useCurrentTeam } from "../../client/team/team-provider";
import { toEventLook } from "../feed/event-looks";
import { formatPersonPath } from "./paths";
import type { PersonRow } from "./views";

/** Everyone by what they are in the estate, with the last thing each did. */
export const PeoplePage = ({ people }: { people: ReadonlyArray<PersonRow> }) => {
  const { user } = useSession();
  const team = useCurrentTeam();

  const listRole = (role: EstateMemberRole) =>
    people
      .filter((person) => person.role === role)
      .map(({ id, name, avatarImageId, isAdmin, lastEvent }) => ({
        id: String(id),
        name,
        src: formatAvatarUrl(avatarImageId),
        href: formatPersonPath(id),
        role: formatMemberAccess({ role, isAdmin }),
        isViewer: Number(id) === user.id,
        lastEvent: lastEvent ? { ...lastEvent, ...toEventLook(lastEvent.kind) } : null,
      }));

  return (
    <ToolHomePage tool={{ name: () => "People" }}>
      <PeopleDirectory
        estate={{
          id: String(team.id),
          name: team.name,
          src: formatAvatarUrl(team.avatarImageId),
        }}
        groups={[
          { title: "Managing agents", people: listRole(EstateMemberRole.AGENT) },
          { title: "Council", people: listRole(EstateMemberRole.COUNCIL) },
        ]}
      />
    </ToolHomePage>
  );
};
