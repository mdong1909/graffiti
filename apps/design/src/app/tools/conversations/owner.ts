import { conversationKey } from "@graffiti/shared/conversations/conversations.ts";
import type { ConversationNouns } from "@graffiti/ui/conversations";

import type { PersonLike, PersonRef } from "../../client/identity/person.ts";

/**
 * Whose conversation it is: a profile's person, a team page's team, or a sketch, by its path name.
 * A person comes with the profile's own record (`person`), or what it draws while it loads.
 */
export type ConversationOwner =
  | {
      kind: "person";
      username: string;
      name: string;
      firstName: string;
      person: PersonRef | PersonLike;
    }
  | { kind: "team"; slug: string; name: string }
  | { kind: "sketch"; name: string; title: string };

/** What a conversation is called and how its lines say who chose, as the viewer reads them. */
export interface ConversationWording {
  key: string;
  /** "Tomás’s wall", "Workers wall": Manage access's title. */
  name: string;
  /** The composer's placeholder. */
  placeholder: string;
  /** Who chose and who locked, by first name; null for a team or a sketch, whose lines say "the owner". */
  owner: string | null;
  nouns: ConversationNouns;
  /** Manage access's line under the conversation's name. */
  kind: string;
}

/**
 * How Graffiti words a conversation for `viewer` (a username, or null): a profile's is its
 * person's wall, "your wall" to them, and a team page's is the team's wall.
 */
export function conversationWording(
  owner: ConversationOwner,
  viewer: string | null,
): ConversationWording {
  if (owner.kind === "sketch") {
    return {
      key: conversationKey({ kind: "sketch", id: owner.name }),
      name: `${owner.title} sketch`,
      placeholder: "Comment on this sketch…",
      owner: null,
      nouns: { subject: "the sketch", thread: "the comments" },
      kind: "Comments on a sketch",
    };
  }
  if (owner.kind === "team") {
    return {
      key: conversationKey({ kind: "team", id: owner.slug }),
      name: `${owner.name} wall`,
      placeholder: `Write on the ${owner.name} wall…`,
      owner: null,
      nouns: { subject: "the team’s page", thread: "the wall", owners: "the team’s leads" },
      kind: "Wall on a team page",
    };
  }
  const own = viewer !== null && viewer === owner.username;
  return {
    key: conversationKey({ kind: "person", id: owner.username }),
    name: `${owner.firstName}’s wall`,
    placeholder: own ? "Write on your wall…" : `Write on ${owner.firstName}’s wall…`,
    owner: owner.firstName,
    nouns: {
      subject: own ? "your profile" : `${owner.firstName}’s profile`,
      thread: "the wall",
    },
    kind: "Wall on a profile",
  };
}
