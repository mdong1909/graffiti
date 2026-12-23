import { firstName } from "@graffiti/ui/people/identity";
import type { IdentityPerson } from "@graffiti/ui/people/identity";
import type { ViewRef } from "react-fate";

import { getCloudflareUsername } from "../../shared/user.ts";
import type { ProfileEmoji } from "./emojiBadge.ts";

/**
 * The shared way Graffiti shows a person, one component per file beside this one:
 * `PersonAvatar` for the photo, `PersonName` for an inline name, `PersonRow` for an avatar with
 * a name and caption, `PersonGrid` for groups, and `PersonHoverCard`
 * around any of them.
 *
 * Everywhere Graffiti names someone, it's a `PersonName`: their avatar sized to the text, then
 * their name, linking to their profile with their hover card. `avatar={false}` is only for a
 * name beside a larger photo of the same person (a row, a post, a comment, an activity line), and
 * `team` adds their team's mark and name. Inside a link already (`InsideLink`), a name keeps its
 * card but isn't a second link. Someone without a profile gets neutral initials and plain text.
 * A list names each person in turn ("A, B, and C"), the comma against each name. Pages don't
 * import `profileHref`, `PersonHoverCard`, or `AccountAvatar` to make a name of their own; a repo
 * check keeps it that way.
 *
 * `PersonAvatar` and `PersonName` take either a fate ref to a `Person` (they read their own view
 * from `./views`) or plain `PersonLike` data, for people that aren't fate records, like chat
 * senders and search results. Plain data says whether they have a photo (`hasPhoto`); a source
 * that can't know passes `"unknown"`, and the avatar reads their record by username. Rows and
 * groups take refs. Names, rows and avatars link to the person's profile
 * (`/~username`) and open their hover card, which finds what fate already has for them by
 * username, so nobody passes it anything.
 */

export { firstName };

export type PersonRef = ViewRef<"Person">;

/** A person from plain data, for people that aren't fate records. */
export interface PersonLike {
  name: string;
  email: string | null;
  /** Their Graffiti username, when known without a Cloudflare email (mentions know only this). */
  username?: string | null | undefined;
  /**
   * Whether they have a photo, read from their record (`PersonAvatarView`, or the person fields in
   * `person-views.ts`). Without one the avatar shows initials and never asks for a photo.
   * `"unknown"` is only for a source that names them without their record (a mention, a Jira
   * assignee): the avatar draws their initials, reads their record by username, and fades their
   * photo in when they have one.
   */
  hasPhoto: boolean | "unknown";
  /** Changes with each uploaded photo, so the browser fetches the new one. */
  photoVersion?: string | null | undefined;
  /** The emoji they set on their profile, shown on their avatar's corner. */
  emoji?: ProfileEmoji | null | undefined;
  /** The color they picked (`#rrggbb`), which their initials take; neutral without one. */
  color?: string | null | undefined;
  /** Fate data isn't plain: pass it as a ref, so the component reads its own view. */
  __typename?: never;
}

/**
 * Someone a streaming search result names by username or email, outside fate: their avatar reads
 * the record to learn whether there's a photo. Anything fate serves names people as `Person` refs
 * (a relation), with their name beside it for anyone without a profile.
 */
export function personWithoutRecord({
  name,
  email,
  username,
}: {
  name: string;
  email: string | null;
  username?: string | null | undefined;
}): PersonLike {
  return { name, email, username, hasPhoto: "unknown" };
}

/**
 * Someone a fate record names: their `Person` ref, or for anyone without a profile (a bot, an
 * outside sender), the name the record holds beside it, drawn with initials and no link.
 */
export function personOrName(person: PersonRef | null, name: string): PersonRef | PersonLike {
  return person ?? { name, email: null, hasPhoto: false };
}

/** Whether a component was handed a fate ref rather than plain data. */
export function isPersonRef(person: PersonRef | PersonLike): person is PersonRef {
  return typeof person.__typename === "string";
}

/** Their Graffiti username: the one given, or from a Cloudflare email. Nobody else has a profile. */
export function profileUsername(person: PersonLike): string | null {
  return person.username ?? getCloudflareUsername(person.email);
}

export function profileHref(username: string) {
  return `/~${encodeURIComponent(username)}` as const;
}

/**
 * The photo URL for an avatar shown `size` pixels wide, only for someone whose record says they
 * have one. People serves 48, 128 and 256 px photos; this asks for the smallest that stays sharp on
 * a 2x screen.
 */
export function personAvatarSrc(person: PersonLike, size = 28): string | null {
  const email = person.email;
  if (person.hasPhoto !== true || !email) {
    return null;
  }
  const people = size <= 24 ? "sm" : size <= 64 ? "md" : "lg";
  const version = person.photoVersion ? `&v=${encodeURIComponent(person.photoVersion)}` : "";
  return `/api/people/avatar?email=${encodeURIComponent(email)}&size=${people}${version}`;
}

/** Their People photo, passing over one uploaded to Graffiti: what removing that goes back to. */
export function peoplePhotoSrc(person: PersonLike, size = 28): string | null {
  const src = personAvatarSrc({ ...person, hasPhoto: true, photoVersion: null }, size);
  return src && `${src}&source=people`;
}

/** What `PersonAvatarView` reads of someone, as `identityPerson` takes it. */
export function personFromView(data: {
  id: string;
  name: string | null;
  email: string | null;
  hasPhoto: boolean;
  photoVersion: string | null;
  color: string;
}): PersonLike {
  return {
    name: data.name ?? data.id,
    email: data.email,
    username: data.id,
    hasPhoto: data.hasPhoto,
    photoVersion: data.photoVersion,
    color: data.color,
  };
}

/**
 * What `@graffiti/ui/people`'s avatars and names draw for them: their username, name, photo and color.
 * Graffiti's records know people by their username, so it's their `id` and their `handle` both.
 */
export function identityPerson(person: PersonLike): IdentityPerson {
  const username = profileUsername(person);
  return {
    id: username,
    handle: username,
    name: person.name,
    photo: (pixels) => personAvatarSrc(person, pixels),
    color: person.color ?? null,
  };
}
