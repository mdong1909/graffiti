import { TeamName as SharedTeamName } from "@graffiti/ui/people/TeamName";
import type { MantineSize } from "@mantine/core";
import { useView } from "react-fate";

import { identityTeam } from "./team.tsx";
import type { TeamRef } from "./team.tsx";
import { TeamAvatarView, TeamNameView } from "./views.ts";

type TeamNameProps = {
  team: TeamRef;
  /** Off inside something that already opens its card. */
  hoverCard?: boolean;
  /** Its mark before the name; the ref must carry `TeamAvatarView`. */
  mark?: boolean;
  size?: MantineSize | undefined;
  fw?: number;
  c?: string;
  className?: string | undefined;
};

/**
 * A team's name, linking to its page with its hover card: `@graffiti/ui/people`'s `TeamName`, read
 * from a fate ref carrying `TeamNameView`, or `TeamAvatarView` for its `mark`.
 */
export function TeamName({ mark = false, ...props }: TeamNameProps) {
  return mark ? <MarkedTeamName {...props} /> : <PlainTeamName {...props} />;
}

function PlainTeamName({ team, ...props }: Omit<TeamNameProps, "mark">) {
  const data = useView(TeamNameView, team);
  return <SharedTeamName team={data} {...props} />;
}

function MarkedTeamName({ team, ...props }: Omit<TeamNameProps, "mark">) {
  const data = useView(TeamAvatarView, team);
  return (
    <SharedTeamName
      team={identityTeam({
        name: data.name,
        slug: data.id,
        iconVersion: data.iconVersion,
        color: data.color,
      })}
      mark
      {...props}
    />
  );
}
