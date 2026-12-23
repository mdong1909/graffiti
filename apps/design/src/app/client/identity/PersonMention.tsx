// @ts-nocheck -- it reads records, and there is no server to type them yet

import { QuietErrorBoundary } from "@graffiti/shell/errors/index.ts";
import { PersonMention as SharedPersonMention } from "@graffiti/ui/people/PersonMention";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { Suspense } from "react";
import { useFateClient, useRequest, useView } from "react-fate";

import { isMissing } from "./missing.ts";
import { identityPerson, personFromView } from "./person.ts";
import type { PersonRef } from "./person.ts";
import { PersonAvatarView, PersonRowView, personMentionRequest } from "./views.ts";

/**
 * Someone mentioned in a wiki page, wall post or comment, in the middle of a sentence: `@` and
 * People's name for them, linking to their profile, with their card on hover. Until People
 * answers, the name the text gave stands, dimmed. Someone People doesn't know
 * (they've left, or the username is wrong) is asked for once and their name is text, with no
 * link to a profile that isn't there.
 */
export function PersonMention({ username, name }: { username: string; name: string }) {
  const plain = <Mention username={username} name={name} />;
  return (
    <QuietErrorBoundary name="PersonMention" fallback={plain}>
      <Suspense fallback={plain}>
        <PersonMentionWithPhoto username={username} name={name} />
      </Suspense>
    </QuietErrorBoundary>
  );
}

function PersonMentionWithPhoto({ username, name }: { username: string; name: string }) {
  const fate = useFateClient();
  const { person: ref } = useRequest(personMentionRequest(username));
  const missing = isMissing(fate, PersonRowView, ref);
  // A root ref carries only the view it was requested with; its data carries the rest.
  const person = useView(PersonRowView, missing ? undefined : (ref ?? undefined));
  if (missing) {
    // No profile to link to or show a card for.
    return <SharedPersonMention person={{ id: null, name }} pending />;
  }
  if (!person) {
    return <Mention username={username} name={name} />;
  }
  return <Loaded person={person} />;
}

/** People's name, over Confluence's, which can be just the username. */
function Loaded({ person }: { person: PersonRef }) {
  const data = useView(PersonAvatarView, person);
  return <SharedPersonMention person={identityPerson(personFromView(data))} />;
}

/** Before their record arrives: the name as written, linking to their profile with its card. */
function Mention({ username, name }: { username: string; name: string }) {
  return <SharedPersonMention person={{ id: username, handle: username, name }} pending />;
}
