import type { IdentityApp } from "@graffiti/ui/people/identity";

import { profileHref } from "./person.ts";
import { PersonCard } from "./PersonCard.tsx";
import { teamHref } from "./team.tsx";
import { TeamCard } from "./TeamCard.tsx";
import { PersonCardView, TeamCardView } from "./views.ts";

/**
 * Where Graffiti's people and teams lead, for `@graffiti/ui/people`'s names, avatars and marks: a
 * person's profile (`/~username`) and team page (`/+slug`), and the cards that start their fate
 * request on hover intent. `AppProviders` puts it around the app.
 */
export const graffitiIdentity: IdentityApp = {
  personHref: profileHref,
  personCard: ({ id, name }) => ({
    card: <PersonCard username={id} name={name} />,
    request: { person: { id, view: PersonCardView } },
  }),
  teamHref,
  teamCard: ({ id, name }) => ({
    card: <TeamCard slug={id} name={name} />,
    request: { team: { id, view: TeamCardView } },
  }),
};
