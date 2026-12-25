import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { ToolHomePage } from "@graffiti/shell/layouts/ToolHomePage.tsx";
import { PeopleDirectory } from "@graffiti/ui/people/PeopleDirectory";

import { useSession } from "../../client/auth/session";
import { formatPersonPath } from "./paths";
import type { PersonRow } from "./views";

/** Everyone by what they are in the estate, with the last thing each did. */
export const PeoplePage = ({ people }: { people: ReadonlyArray<PersonRow> }) => {
  const { user } = useSession();

  const listRole = (role: TeamMemberRole) =>
    people
      .filter((person) => person.role === role)
      .map(({ id, name, avatarImageId, isAdmin, lastEvent }) => ({
        id: String(id),
        name,
        src: formatAvatarUrl(avatarImageId),
        href: formatPersonPath(id),
        isAdmin,
        isViewer: Number(id) === user.id,
        lastEvent: lastEvent ?? null,
      }));

  return (
    <ToolHomePage tool={{ name: () => "People" }}>
      <PeopleDirectory
        groups={[
          { title: "Managing agents", people: listRole(TeamMemberRole.AGENT) },
          { title: "Council", people: listRole(TeamMemberRole.COUNCIL) },
        ]}
      />
    </ToolHomePage>
  );
};
