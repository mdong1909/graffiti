import { Link } from "@void/react";

import { InlineReference } from "../InlineReference.tsx";
import { useIdentity } from "./identity.tsx";
import type { IdentityPerson } from "./identity.tsx";
import { PersonCardOn } from "./PersonAvatar.tsx";

/**
 * Someone mentioned in the middle of a message: `@` and their name on a blue tint
 * (`InlineReference`'s `mention`), linking to their page with their hover card, or with their
 * email as its tip where the app gives people no card. It never shows their photo, so it can't be
 * mistaken for a name the page draws (`PersonName`), like the message's author above it.
 * `pending` while the app is still reading who they are: the name as written, dimmed.
 *
 * ```tsx
 * Can you check this, <PersonMention person={riley} />?
 * ```
 */
export function PersonMention({
  person,
  pending = false,
}: {
  person: IdentityPerson;
  pending?: boolean | undefined;
}) {
  const app = useIdentity();
  const href = person.handle ? app.personHref?.(person.handle) : undefined;
  const carded = Boolean(person.id && app.personCard);
  const reference = (
    <InlineReference
      {...(href && { component: Link, href })}
      mention
      {...(pending && { state: "pending" as const })}
      label={person.name}
      {...(!carded && person.email && { title: person.email })}
    />
  );
  return carded && person.id ? (
    <PersonCardOn id={person.id} name={person.name} handle={person.handle}>
      {reference}
    </PersonCardOn>
  ) : (
    reference
  );
}
