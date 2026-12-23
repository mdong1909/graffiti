import { UsersThreeIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";

import { InlineReference } from "../InlineReference.tsx";
import { useIdentity } from "./identity.tsx";
import type { IdentityTeam } from "./identity.tsx";
import { TeamCardOn, TeamMark } from "./TeamMark.tsx";

/**
 * A team mentioned in the middle of a message: its mark and name, drawn as every reference in a
 * sentence is (`InlineReference`), linking to its page with its hover card. `pending` while the
 * app is still reading the team: the name as written with a team icon. `short` is what a compact
 * reference shows, like its handle.
 */
export function TeamMention({
  team,
  pending = false,
  short,
}: {
  team: IdentityTeam;
  pending?: boolean | undefined;
  short?: string | undefined;
}) {
  const href = useIdentity().teamHref?.(team.id);
  return (
    <TeamCardOn id={team.id} name={team.name}>
      <InlineReference
        {...(href && { component: Link, href })}
        {...(pending
          ? { state: "pending" as const, mark: <UsersThreeIcon weight="bold" /> }
          : { photo: true, mark: <TeamMark team={team} size={18} />, short })}
        label={team.name}
      />
    </TeamCardOn>
  );
}
