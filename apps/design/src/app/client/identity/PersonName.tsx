// @ts-nocheck -- it reads records, and there is no server to type them yet

import { PersonName as SharedPersonName } from "@graffiti/ui/people/PersonName";
import type { PersonNameProps } from "@graffiti/ui/people/PersonName";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { useView } from "react-fate";
import type { ViewRef } from "react-fate";

import { identityPerson, isPersonRef, personFromView, profileUsername } from "./person.ts";
import type { PersonLike, PersonRef } from "./person.ts";
import { identityTeam } from "./team.tsx";
import { useLookedUpPerson } from "./useLookedUpPerson.ts";
import { PersonNameView, PersonTeamView, TeamAvatarView } from "./views.ts";

type Props = Omit<PersonNameProps, "person" | "team"> & {
  /**
   * A fate ref carrying `PersonNameView`, or plain data for someone fate has no record of (a
   * streaming search row, a bot named by a record beside its null relation). Plain data with a
   * username links and opens their card like a ref.
   */
  person: PersonRef | PersonLike;
  /**
   * Their team's mark and name after theirs, dimmed. Needs a fate ref that also carries
   * `PersonTeamView`; plain data has no team to show.
   */
  team?: boolean | undefined;
};

/**
 * A person's avatar and name, linking to their profile with their hover card: `@graffiti/ui/people`'s
 * `PersonName`, drawn from Graffiti's `Person` records. Fits inline in text. Someone without a
 * profile (an address outside the company, a blog's byline) gets neutral initials and their name
 * as plain text, with no link or card.
 */
export function PersonName({ person, team, ...props }: Props) {
  if (isPersonRef(person)) {
    return <NameFromRef person={person} team={team} {...props} />;
  }
  const username = profileUsername(person);
  return person.hasPhoto === "unknown" && username && props.avatar !== false ? (
    <NameLookingUp person={person} username={username} {...props} />
  ) : (
    <SharedPersonName person={identityPerson(person)} {...props} />
  );
}

/** Someone a source names without saying whether they have a photo, which their record does. */
function NameLookingUp({
  person,
  username,
  ...props
}: Omit<Props, "person" | "team"> & { person: PersonLike; username: string }) {
  const found = useLookedUpPerson(person, username);
  return <SharedPersonName person={identityPerson(found.person)} {...props} />;
}

function NameFromRef({ person, team, ...props }: Omit<Props, "person"> & { person: PersonRef }) {
  const data = useView(PersonNameView, person);
  const teamRef = useView(PersonTeamView, team ? person : undefined)?.team ?? null;
  const shown = identityPerson(personFromView(data));
  return teamRef ? (
    <NameWithTeam person={shown} team={teamRef} {...props} />
  ) : (
    <SharedPersonName person={shown} {...props} />
  );
}

/** A name with their team after it, read from the team's own view. */
function NameWithTeam({
  team,
  ...props
}: Omit<PersonNameProps, "team"> & { team: ViewRef<"Team"> }) {
  const data = useView(TeamAvatarView, team);
  return (
    <SharedPersonName
      {...props}
      team={identityTeam({
        name: data.name,
        slug: data.id,
        iconVersion: data.iconVersion,
        color: data.color,
      })}
    />
  );
}
