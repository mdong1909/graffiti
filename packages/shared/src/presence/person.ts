import type { AvatarHere } from "../avatarHere.ts";
import { firstName } from "../firstName.ts";

/**
 * Someone on the same thing as you, as every presence piece draws them: who's here, the list a
 * presence mark opens, is typing, cursors, carets, and someone else's draft. One shape for all of
 * them, so an app hands the same object to each. `usePeopleHere` and the other hooks build them
 * from a subject's room.
 */
export interface PresencePerson {
  /** Who it is, stable across their tabs: the email Access verifies, in Graffiti. */
  id: string;
  name: string;
  /** Their photo; their initials without one. */
  src?: string | null | undefined;
  /** Their profile color, any CSS color or palette name `accentStyle` takes. */
  color: string;
  state: PresenceState;
  /**
   * Whether they see drafts as they're written, which the room sets from its own check and a
   * client never does. An eye marks them in the people list.
   */
  live?: boolean | undefined;
}

/**
 * What someone here is doing: writing (a reply, a prompt, a field), only viewing, or idle, when
 * they haven't moved or typed for a while. Never "away".
 */
export type PresenceState = "writing" | "viewing" | "idle";

/** How each state reads in a tip ("Priya Raman, viewing") and heads its group in the people list. */
export const PRESENCE_STATE_WORDS: Record<PresenceState, string> = {
  writing: "Writing",
  viewing: "Viewing",
  idle: "Idle",
};

/** The tip on someone's face: their name and what they're doing. */
export function presenceTip(person: Pick<PresencePerson, "name" | "state">): string {
  return `${person.name}, ${PRESENCE_STATE_WORDS[person.state].toLowerCase()}`;
}

/** What `AccountAvatar`'s `here` takes for someone here. */
export function avatarHere(person: Pick<PresencePerson, "color" | "state">): AvatarHere {
  return { color: person.color, idle: person.state === "idle" };
}

/** How many people are here, as the mark that opens the list names it for screen readers. */
export function hereCount(count: number): string {
  return count === 1 ? "1 person here" : `${count} people here`;
}

/**
 * Who's typing, as `TypingIndicator`'s tip and screen readers say it: one full name, two first
 * names, or a count past that. Never drawn as text.
 */
export function typingLabel(people: ReadonlyArray<{ name: string }>): string {
  const [one, two] = people;
  if (one && people.length === 1) {
    return `${one.name} is typing`;
  }
  if (one && two && people.length === 2) {
    return `${firstName(one.name)} and ${firstName(two.name)} are typing`;
  }
  return `${people.length} people are typing`;
}
