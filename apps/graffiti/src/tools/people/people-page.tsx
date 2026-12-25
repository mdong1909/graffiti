import { formatMemberAccess } from "@graffiti/shared/constants/teams-translations.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { ToolHomePage } from "@graffiti/shell/layouts/ToolHomePage.tsx";
import { PeopleDirectory } from "@graffiti/ui/people/PeopleDirectory";

import { useSession } from "../../client/auth/session";
import { formatPersonPath } from "./paths";
import type { PersonRow } from "./views";

/** The viewer, then everyone else by what they are in the estate. */
export const PeoplePage = ({ people }: { people: ReadonlyArray<PersonRow> }) => {
  const { user } = useSession();
  const isViewer = ({ id }: PersonRow) => Number(id) === user.id;
  const others = people.filter((person) => !isViewer(person));

  const listRole = (role: TeamMemberRole) =>
    others
      .filter((person) => person.role === role)
      .map((person) => ({
        ...toDirectoryPerson(person),
        caption: person.email,
        detail: person.isAdmin ? "Admin" : undefined,
      }));

  return (
    <ToolHomePage tool={{ name: () => "People" }}>
      <PeopleDirectory
        groups={[
          {
            title: "You",
            people: people.filter(isViewer).map((person) => ({
              ...toDirectoryPerson(person),
              caption: formatMemberAccess(person),
            })),
          },
          { title: "Managing agents", people: listRole(TeamMemberRole.AGENT) },
          { title: "Council", people: listRole(TeamMemberRole.COUNCIL) },
        ]}
      />
    </ToolHomePage>
  );
};

const toDirectoryPerson = ({ id, name, avatarImageId }: PersonRow) => ({
  id: String(id),
  name,
  src: formatAvatarUrl(avatarImageId),
  href: formatPersonPath(id),
});
