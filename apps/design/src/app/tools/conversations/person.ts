import type { CommentPerson } from "@graffiti/ui/conversations";
import type { ViewRef } from "react-fate";

import { personWithoutRecord } from "../../client/identity/person.ts";
import type { PersonLike, PersonRef } from "../../client/identity/person.ts";

/**
 * A person the package hands Graffiti's slots (`CommentPerson.record`, `ConversationGrantee.person`),
 * as the `Person` ref it is: the package types it by no app's graph. It carries what `PersonAvatar`
 * and `PersonName` read, since `CONVERSATION_VIEWS` selects them.
 */
function isPersonRecord(record: ViewRef<string>): record is PersonRef {
  return record.__typename === "Person";
}

/**
 * Someone a conversation names, as Graffiti's person components take them: their `Person` record,
 * or for someone without one (the viewer, a comment still being saved) their email and name.
 */
export function conversationPerson(person: CommentPerson): PersonRef | PersonLike {
  return person.record && isPersonRecord(person.record)
    ? person.record
    : personWithoutRecord(person);
}
