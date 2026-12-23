import type { IdentityTeam } from "@graffiti/ui/people/identity";
import { TeamMark as SharedTeamMark } from "@graffiti/ui/people/TeamMark";
import { useView } from "react-fate";

import { identityTeam, isTeamRef } from "./team.tsx";
import type { TeamLike, TeamRef } from "./team.tsx";
import { TeamAvatarView } from "./views.ts";

type Props = {
  /** A fate ref carrying `TeamAvatarView`, or plain data for teams that aren't fate records. */
  team: TeamRef | TeamLike;
  size?: number | undefined;
  /** An image to show instead of the team's own: an icon picked in Edit team, not yet saved. */
  src?: string | null | undefined;
};

/**
 * A team's mark: its uploaded icon, an icon or emoji picked for it, or its initials, on a muted
 * tint of the team's color (an icon that names a color of its own is drawn in that).
 * Rounded squares, so teams read differently from people's round photos. Who leads the team is
 * never drawn on it: `TeamRow` names them beside it.
 */
export function TeamMark({ team, ...props }: Props) {
  return isTeamRef(team) ? (
    <MarkFromRef team={team} {...props} />
  ) : (
    <Mark team={identityTeam({ ...team, slug: team.slug ?? team.name })} {...props} />
  );
}

function MarkFromRef({ team, ...props }: Omit<Props, "team"> & { team: TeamRef }) {
  const data = useView(TeamAvatarView, team);
  return (
    <Mark
      team={identityTeam({
        name: data.name,
        slug: data.id,
        iconVersion: data.iconVersion,
        color: data.color,
      })}
      {...props}
    />
  );
}

function Mark({ team, size, src }: Omit<Props, "team"> & { team: IdentityTeam }) {
  return (
    <SharedTeamMark team={src ? { ...team, photo: src, icon: undefined } : team} size={size} />
  );
}
